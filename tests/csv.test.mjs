import test from "node:test";
import assert from "node:assert/strict";
import {csvCell, toCsv} from "../src/lib/csv.ts";

test("quotes CSV values and escapes embedded quotes", () => {
  assert.equal(csvCell('North "Store"'), '"North ""Store"""');
  assert.equal(csvCell("line 1\nline 2"), '"line 1\nline 2"');
});

test("neutralizes spreadsheet formulas after leading whitespace", () => {
  for (const value of ["=1+1", "  =1+1", "\t=1+1", "\r\n@SUM(A1:A2)", "+cmd", "-2+3"]) {
    assert.equal(csvCell(value).startsWith('"\''), true, JSON.stringify(value));
  }
});

test("keeps ordinary values and emits UTF-8 BOM with CRLF rows", () => {
  assert.equal(csvCell("Order 123"), '"Order 123"');
  assert.equal(toCsv([["a", "b"], ["1", "2"]]), "\uFEFF\"a\",\"b\"\r\n\"1\",\"2\"");
});
