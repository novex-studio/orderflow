import test from "node:test";
import assert from "node:assert/strict";
import {hasMinimumRole} from "../src/lib/access-control.ts";

test("role hierarchy grants only the required minimum role", () => {
  const roles = ["VIEWER", "MANAGER", "ADMIN", "OWNER"];
  for (const [actualIndex, actual] of roles.entries()) {
    for (const [requiredIndex, required] of roles.entries()) {
      assert.equal(hasMinimumRole(actual, required), actualIndex >= requiredIndex, `${actual} -> ${required}`);
    }
  }
});

test("unknown roles fail closed at runtime", () => {
  assert.equal(hasMinimumRole("UNKNOWN", "VIEWER"), false);
  assert.equal(hasMinimumRole("OWNER", "UNKNOWN"), false);
});
