import test from "node:test";
import assert from "node:assert/strict";
import {calculateTelegramLineTotal, parseTelegramBuyArguments} from "../src/lib/telegram-order.ts";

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
});

test("rejects unsafe totals and invalid values", () => {
  assert.equal(calculateTelegramLineTotal(Number.MAX_SAFE_INTEGER, 2), null);
  assert.equal(calculateTelegramLineTotal(-1, 1), null);
  assert.equal(calculateTelegramLineTotal(100, 0), null);
});
