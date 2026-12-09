export const CHAPTER_TIME_ZONE = "America/Los_Angeles";

/**
 * The CMS date-time picker stores wall-clock time with no zone
 * ("2027-01-31T23:59"); the chapter means Pacific time, whatever zone the build
 * runs in. Values that already carry a zone are taken as-is. Returns null if
 * the value is not a date.
 */
export function pacificTimeToIso(value: string): string | null {
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(value);
  const asUtc = Date.parse(hasZone ? value : `${value}Z`);
  if (Number.isNaN(asUtc)) return null;
  if (hasZone) return new Date(asUtc).toISOString();

  // Shift by Pacific's UTC offset at that moment; the second pass settles
  // values that sit next to a daylight-saving change.
  let instant = asUtc;
  for (let pass = 0; pass < 2; pass++) {
    instant = asUtc - utcOffsetMs(instant, CHAPTER_TIME_ZONE);
  }
  return new Date(instant).toISOString();
}

function utcOffsetMs(instant: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wallClock = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return wallClock - Math.floor(instant / 1000) * 1000;
}
