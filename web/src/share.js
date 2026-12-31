// The text and the picture people post. Neither shows any part of a solution.
import { currentLanguage, dateOfDay, drops, number, t } from "./i18n.js";
import { boardSize, drawBoard, drawDrop, drawSky } from "./render.js";

export const CARD = { width: 1200, height: 675 };
const PIXEL = 5;
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
export const X_LOGO =
  "M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z";

export function shareLink(day) {
  const link = new URL(location.pathname, location.origin);
  if (day) link.searchParams.set("day", day);
  link.searchParams.set("lang", currentLanguage());
  return link.href;
}

const headline = ({ name, cleared, spent, minimum }) => [
  name,
  cleared ? t("share.used", { drops: drops(spent), minimum }) : t("share.gave_up", { drops: drops(minimum) }),
];

export function shareText(result) {
  return [
    `Coffinated · ${headline(result).join("\n")}`,
    ...(result.perfect ? [t("share.perfect")] : []),
    shareLink(result.day),
    t("share.by"),
  ].join("\n");
}

/** Writes text at the largest size, up to `size`, that fits in `room` pixels. */
function write(ctx, text, x, y, { size, room, font = SANS, weight = 400, color = "#f2f4ff", align = "left" }) {
  let fitted = size;
  do {
    ctx.font = `${weight} ${fitted}px ${font}`;
    fitted -= 1;
  } while (ctx.measureText(text).width > room && fitted > 12);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

/** Draws the card for a result on a vault at its start (`view`). */
export function drawCard(canvas, { result, view, palette }) {
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const ctx = canvas.getContext("2d");

  // The art is drawn small and scaled up whole, so that every pixel stays square.
  const art = document.createElement("canvas");
  art.width = CARD.width / PIXEL;
  art.height = CARD.height / PIXEL;
  drawSky(art.getContext("2d"), art.width, art.height, result.cleared ? 0 : 1);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(art, 0, 0, CARD.width, CARD.height);
  ctx.fillStyle = "rgba(6, 9, 25, 0.62)";
  ctx.fillRect(0, 0, CARD.width, CARD.height);

  const board = document.createElement("canvas");
  const size = boardSize(view);
  board.width = size.width;
  board.height = size.height;
  drawBoard(board.getContext("2d"), view, { palette });
  const scale = Math.floor(Math.min(480 / size.width, 555 / size.height) * 2) / 2;
  const [width, height] = [size.width * scale, size.height * scale];
  ctx.drawImage(board, 1140 - 480 / 2 - width / 2, (CARD.height - height) / 2, width, height);

  const left = 64;
  const room = 540;
  write(ctx, "Coffinated", left, 122, { size: 78, room, font: SERIF, weight: 700 });
  write(ctx, result.date ? `${result.name} · ${result.date}` : result.name, left, 176, {
    size: 30, room, color: "#b9c4ee",
  });

  drawDrop(ctx, left, 262, 16);
  const count = result.cleared ? number(result.spent) : number(result.minimum);
  write(ctx, count, left + 108, 356, { size: 138, room: 400, font: SERIF, weight: 700 });
  write(ctx, headline(result)[1], left, 430, { size: 34, room });
  if (result.perfect) {
    write(ctx, `☾ ${t("share.perfect")}`, left, 494, { size: 42, room, font: SERIF, weight: 700, color: "#ffe08a" });
  }

  ctx.save();
  ctx.translate(left, 572);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = "#f2f4ff";
  ctx.fill(new Path2D(X_LOGO));
  ctx.restore();
  write(ctx, "@felipebossolani", left + 52, 601, { size: 30, room: 480, weight: 600 });
}

const toBlob = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/png"),
  );

export async function cardFile(content) {
  const canvas = document.createElement("canvas");
  drawCard(canvas, content);
  const name = content.result.day ? `coffinated-day-${content.result.day}.png` : "coffinated.png";
  return new File([await toBlob(canvas)], name, { type: "image/png" });
}

export function download(file) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

/** Shares picture and text, or downloads one and copies the other. Answers a message key or null. */
export async function share(content) {
  const file = await cardFile(content);
  const text = shareText(content.result);
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return null;
    } catch (error) {
      if (error.name === "AbortError") return null;
      // Some browsers refuse a share they said they could do: fall through to the download.
    }
  }
  download(file);
  await navigator.clipboard.writeText(text);
  return "share.copied";
}
