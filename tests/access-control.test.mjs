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

test("unknown roles are not accepted by the typed access helper at runtime", () => {
  assert.throws(() => hasMinimumRole("UNKNOWN", "VIEWER"));
});
