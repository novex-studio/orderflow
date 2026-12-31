import test from "node:test";
import assert from "node:assert/strict";
import {calculateTelegramLineTotal, isPrivateTelegramChat, isValidTelegramUpdateId, parseTelegramBuyArguments} from "../src/lib/telegram-order.ts";

test("parses a stable product ID with default quantity", () => {
  assert.deepEqual(parseTelegramBuyArguments(["clxProduct_123"]), {productId: "clxProduct_123", quantity: 1});
});

test("parses an explicit quantity", () => {
  assert.deepEqual(parseTelegramBuyArguments(["product-123", "99"]), {productId: "product-123", quantity: 99});
});

test("rejects malformed product IDs or quantities", () => {
  for (const args of [[], [""], ["a".repeat(65)], ["product", "0"], ["product", "100"], ["product", "1.5"], ["x", "1", "extra"], ["product", "1e2"]]) {
    assert.equal(parseTelegramBuyArguments(args), null, JSON.stringify(args));
  }
});

test("calculates safe minor-unit totals", () => {
  assert.equal(calculateTelegramLineTotal(1299, 3), 3897);
  assert.equal(calculateTelegramLineTotal(0, 1), 0);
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

test("allows customer bot commands only in private chats", () => {
  assert.equal(isPrivateTelegramChat("private"), true);
  for (const type of ["group", "supergroup", "channel", undefined, null, "unknown"]) {
    assert.equal(isPrivateTelegramChat(type), false);
  }
});
