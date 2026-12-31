export function isSupportedTwoDecimalCurrency(value: string): boolean {
  if (!/^[A-Z]{3}$/.test(value)) return false;
  try {
    if (!Intl.supportedValuesOf("currency").includes(value)) return false;
    const digits = new Intl.NumberFormat("en-US", {style: "currency", currency: value}).resolvedOptions().maximumFractionDigits;
    return digits === 2;
  } catch {
    return false;
  }
}

export function isValidTimeZone(value: string): boolean {
  if (!value || value.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", {timeZone: value});
    return true;
  } catch {
    return false;
  }
}
