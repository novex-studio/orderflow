import test from "node:test";
import assert from "node:assert/strict";
import {isValidInvitationToken} from "../src/lib/invitation-token.ts";

test("accepts URL-safe invitation tokens of the expected length", () => {
  assert.equal(isValidInvitationToken("a".repeat(40)), true);
  assert.equal(isValidInvitationToken("A_z-".repeat(10)), true);
});

test("rejects short, long and non URL-safe tokens", () => {
  assert.equal(isValidInvitationToken("a".repeat(39)), false);
  assert.equal(isValidInvitationToken("a".repeat(61)), false);
  assert.equal(isValidInvitationToken("a".repeat(39) + "!"), false);
  assert.equal(isValidInvitationToken(""), false);
});
