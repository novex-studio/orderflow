function getParts(timeZone: string, date: Date) {
  const values = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const part = (type: string) => Number(values.find(value => value.type === type)?.value);
  return {year: part("year"), month: part("month"), day: part("day"), hour: part("hour"), minute: part("minute"), second: part("second")};
}

function zonedMidnight(timeZone: string, year: number, month: number, day: number) {
  const targetUtc = Date.UTC(year, month - 1, day);
  let guess = targetUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = getParts(timeZone, new Date(guess));
    const representedAsUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second);
    const next = targetUtc - (representedAsUtc - guess);
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

export function startOfZonedDay(timeZone: string, referenceDate = new Date(), daysAgo = 0) {
  const local = getParts(timeZone, referenceDate);
  const shifted = new Date(Date.UTC(local.year, local.month - 1, local.day - daysAgo));
  return zonedMidnight(timeZone, shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

export function startOfZonedMonth(timeZone: string, referenceDate = new Date()) {
  const local = getParts(timeZone, referenceDate);
  return zonedMidnight(timeZone, local.year, local.month, 1);
}

export function dayOfMonthInZone(timeZone: string, date: Date) {
  return getParts(timeZone, date).day;
}
