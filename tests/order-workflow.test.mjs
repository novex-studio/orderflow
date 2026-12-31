import test from "node:test";
import assert from "node:assert/strict";
import {canDeleteOrder, canTransitionOrderStatus} from "../src/lib/order-workflow.ts";

test("allows only forward order workflow transitions and cancellation", () => {
  assert.equal(canTransitionOrderStatus("DRAFT", "PENDING"), true);
  assert.equal(canTransitionOrderStatus("PENDING", "CONFIRMED"), true);
  assert.equal(canTransitionOrderStatus("CONFIRMED", "IN_PROGRESS"), true);
  assert.equal(canTransitionOrderStatus("IN_PROGRESS", "COMPLETED"), true);
  for (const status of ["DRAFT", "PENDING", "CONFIRMED", "IN_PROGRESS"]) {
    assert.equal(canTransitionOrderStatus(status, "CANCELLED"), true);
  }
});

test("prevents reopening, skipping stages, and changing terminal statuses", () => {
  assert.equal(canTransitionOrderStatus("DRAFT", "COMPLETED"), false);
  assert.equal(canTransitionOrderStatus("PENDING", "IN_PROGRESS"), false);
  assert.equal(canTransitionOrderStatus("COMPLETED", "PENDING"), false);
  assert.equal(canTransitionOrderStatus("CANCELLED", "PENDING"), false);
  assert.equal(canTransitionOrderStatus("COMPLETED", "CANCELLED"), false);
  assert.equal(canTransitionOrderStatus("DRAFT", "DRAFT"), false);
});

test("only draft and cancelled orders may be deleted", () => {
  assert.equal(canDeleteOrder("DRAFT"), true);
  assert.equal(canDeleteOrder("CANCELLED"), true);
  for (const status of ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"]) {
    assert.equal(canDeleteOrder(status), false, `${status} orders must retain their history`);
  }
});
