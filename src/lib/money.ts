export const MAX_MINOR_UNITS = 2_147_483_647;

export function parseMinorUnits(value: FormDataEntryValue | null): number | null {
  const raw = String(value ?? "").trim();
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(raw)) return null;
  const [whole, fraction = ""] = raw.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount <= MAX_MINOR_UNITS ? amount : null;
}
