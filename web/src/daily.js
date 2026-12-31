// Which vault belongs to which day. One day is one UTC date, the same for everyone.
export const DAYS = 366;
const DAY_MS = 24 * 60 * 60 * 1000;

export function dayOfYear(date) {
  const year = date.getUTCFullYear();
  const midnight = Date.UTC(year, date.getUTCMonth(), date.getUTCDate());
  return (midnight - Date.UTC(year, 0, 1)) / DAY_MS + 1;
}

/** The day in ?day=, or today when it is missing or not from 1 to 366. */
export function chosenDay(search, now) {
  const text = new URLSearchParams(search).get("day") ?? "";
  const day = /^\d{1,3}$/.test(text) ? Number(text) : 0;
  return day >= 1 && day <= DAYS ? day : dayOfYear(now);
}

/** A pack shorter than the year repeats in order. */
export const vaultOfDay = (pack, day) => pack[(day - 1) % pack.length];

/** A year in which this day of the year exists, for writing its date. */
export function yearWith(day, now) {
  const year = now.getUTCFullYear();
  const isLeap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  return day === DAYS && !isLeap ? 2028 : year;
}
