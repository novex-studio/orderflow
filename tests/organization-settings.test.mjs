import test from "node:test";
import assert from "node:assert/strict";
import {isSupportedTwoDecimalCurrency, isValidTimeZone} from "../src/lib/organization-settings.ts";

test("accepts supported ISO currencies that use two minor-unit digits", () => {
  for (const currency of ["USD", "EUR", "GBP", "CAD", "AUD"]) {
    assert.equal(isSupportedTwoDecimalCurrency(currency), true, currency);
  }
});

test("rejects malformed, unsupported and non-two-decimal currencies", () => {
  for (const currency of ["usd", "US", "USDD", "ABC", "JPY", "KWD", ""]) {
    assert.equal(isSupportedTwoDecimalCurrency(currency), false, currency);
  }
});

test("validates IANA time zones", () => {
  assert.equal(isValidTimeZone("UTC"), true);
  assert.equal(isValidTimeZone("Europe/Vienna"), true);
  assert.equal(isValidTimeZone("America/New_York"), true);
  assert.equal(isValidTimeZone("Not/A_Timezone"), false);
  assert.equal(isValidTimeZone(""), false);
});
