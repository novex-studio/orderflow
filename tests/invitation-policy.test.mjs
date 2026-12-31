import test from "node:test";
import assert from "node:assert/strict";
import {evaluateInvitationAcceptance} from "../src/lib/invitation-policy.ts";

const base = {
  acceptedAt: null,
  expiresAt: new Date("2027-01-01T00:00:00.000Z"),
  emailVerified: true,
  invitationEmail: "Member@Example.com",
  sessionEmail: "member@example.com",
  alreadyMember: false,
  now: new Date("2026-12-28T00:00:00.000Z")
};

test("accepts a valid, unexpired invitation for the verified matching email", () => {
  assert.equal(evaluateInvitationAcceptance(base), "ACCEPT");
});

test("rejects invitations already accepted or expired at the exact boundary", () => {
  assert.equal(evaluateInvitationAcceptance({...base, acceptedAt: new Date()}), "EXPIRED");
  assert.equal(evaluateInvitationAcceptance({...base, expiresAt: base.now}), "EXPIRED");
});

test("requires a verified email before membership is created", () => {
  assert.equal(evaluateInvitationAcceptance({...base, emailVerified: false}), "EMAIL_NOT_VERIFIED");
});

test("compares normalized email addresses", () => {
  assert.equal(evaluateInvitationAcceptance({...base, sessionEmail: "someone@example.com"}), "EMAIL_MISMATCH");
  assert.equal(evaluateInvitationAcceptance({...base, sessionEmail: " MEMBER@example.com "}), "ACCEPT");
});

test("does not allow accepting an invitation when already a member", () => {
  assert.equal(evaluateInvitationAcceptance({...base, alreadyMember: true}), "ALREADY_MEMBER");
});
