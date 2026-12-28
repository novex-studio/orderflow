import test from "node:test";
import assert from "node:assert/strict";
import {calculateTelegramLineTotal, isValidTelegramUpdateId, parseTelegramBuyArguments} from "../src/lib/telegram-order.ts";

test("parses a product number with default quantity", () => {
  assert.deepEqual(parseTelegramBuyArguments(["2"]), {productNumber: 2, quantity: 1});
});

test("parses an explicit quantity", () => {
  assert.deepEqual(parseTelegramBuyArguments(["30", "99"]), {productNumber: 30, quantity: 99});
});

test("rejects malformed or out-of-range order commands", () => {
  for (const args of [[], ["0"], ["31"], ["2", "0"], ["2", "100"], ["2", "1.5"], ["x"], ["2", "1", "extra"], ["1e2"]]) {
    assert.equal(parseTelegramBuyArguments(args), null, JSON.stringify(args));
  }
});

test("calculates safe minor-unit totals", () => {
  assert.equal(calculateTelegramLineTotal(1299, 3), 3897);
  assert.equal(calculateTelegramLineTotal(0, 1), 0);
  assert.equal(calculateTelegramLineTotal(21_474_836, 100), null);
});

test("rejects unsafe totals and invalid values", () => {
  assert.equal(calculateTelegramLineTotal(Number.MAX_SAFE_INTEGER, 2), null);
  assert.equal(calculateTelegramLineTotal(21_474_836, 100), null);
  assert.equal(calculateTelegramLineTotal(-1, 1), null);
  assert.equal(calculateTelegramLineTotal(100, 0), null);
});

test("accepts only safe non-negative Telegram update IDs", () => {
  assert.equal(isValidTelegramUpdateId(0), true);
  assert.equal(isValidTelegramUpdateId(123456), true);
  for (const value of [undefined, null, "123", -1, 1.5, Number.MAX_SAFE_INTEGER + 1, NaN]) {
    assert.equal(isValidTelegramUpdateId(value), false);
  }
});
