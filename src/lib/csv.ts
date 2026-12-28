export function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? "");
  const safeText = /^\\s*[=+\\-@]/u.test(text) ? "'"+text : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function toCsv(rows: readonly (readonly (string | number | null | undefined)[])[]) {
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}
