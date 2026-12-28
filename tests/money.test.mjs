import test from "node:test";
import assert from "node:assert/strict";
import {MAX_MINOR_UNITS, parseMinorUnits} from "../src/lib/money.ts";

test("parses decimal money into integer minor units", () => {
  assert.equal(parseMinorUnits("12"), 1200);
  assert.equal(parseMinorUnits("12.3"), 1230);
  assert.equal(parseMinorUnits("12.34"), 1234);
  assert.equal(parseMinorUnits("0.05"), 5);
  assert.equal(parseMinorUnits("0"), 0);
});

test("rejects malformed, negative, over-precision and oversized amounts", () => {
  for (const value of ["", "-1", "+1", "01", "1.234", "1,20", "1e3", "100000000", "NaN"]) {
    assert.equal(parseMinorUnits(value), null, value);
  }
  assert.equal(parseMinorUnits(null), null);
  assert.equal(parseMinorUnits("21474836.47"), MAX_MINOR_UNITS);
  assert.equal(parseMinorUnits("21474836.48"), null);
});
