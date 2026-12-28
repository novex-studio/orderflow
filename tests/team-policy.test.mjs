import test from "node:test";
import assert from "node:assert/strict";
import {
  canChangeMemberRole,
  canInviteRole,
  canManageInvitation,
  canRemoveMember
} from "../src/lib/team-policy.ts";

test("only owners can invite administrators", () => {
  for (const actor of ["VIEWER", "MANAGER", "ADMIN"]) {
    assert.equal(canInviteRole(actor, "ADMIN"), false, `${actor} cannot invite ADMIN`);
  }
  assert.equal(canInviteRole("OWNER", "ADMIN"), true);
  for (const actor of ["VIEWER", "MANAGER", "ADMIN", "OWNER"]) {
    assert.equal(canInviteRole(actor, "MANAGER"), true);
    assert.equal(canInviteRole(actor, "VIEWER"), true);
  }
});

test("members cannot change their own role or an owner's role", () => {
  for (const actor of ["ADMIN", "OWNER"]) {
    assert.equal(canChangeMemberRole(actor, "actor", "MANAGER", "actor", "VIEWER"), false);
    assert.equal(canChangeMemberRole(actor, "actor", "OWNER", "owner", "VIEWER"), false);
  }
});

test("only owners can promote members to admin", () => {
  for (const actor of ["VIEWER", "MANAGER", "ADMIN"]) {
    assert.equal(canChangeMemberRole(actor, "actor", "MANAGER", "target", "ADMIN"), false);
  }
  assert.equal(canChangeMemberRole("OWNER", "owner", "MANAGER", "target", "ADMIN"), true);
});

test("admins cannot change or remove other admins", () => {
  assert.equal(canChangeMemberRole("ADMIN", "admin", "ADMIN", "other-admin", "MANAGER"), false);
  assert.equal(canRemoveMember("ADMIN", "admin", "ADMIN", "other-admin"), false);
  assert.equal(canChangeMemberRole("OWNER", "owner", "ADMIN", "admin", "MANAGER"), true);
  assert.equal(canRemoveMember("OWNER", "owner", "ADMIN", "admin"), true);
});

test("admins can manage managers and viewers; owners can manage all non-owners", () => {
  for (const target of ["MANAGER", "VIEWER"]) {
    assert.equal(canChangeMemberRole("ADMIN", "admin", target, "target", "VIEWER"), true);
    assert.equal(canRemoveMember("ADMIN", "admin", target, "target"), true);
  }
  assert.equal(canChangeMemberRole("OWNER", "owner", "MANAGER", "target", "ADMIN"), true);
  assert.equal(canRemoveMember("OWNER", "owner", "VIEWER", "target"), true);
});

test("only owners can manage administrator invitations", () => {
  for (const actor of ["VIEWER", "MANAGER", "ADMIN"]) {
    assert.equal(canManageInvitation(actor, "ADMIN"), false);
  }
  assert.equal(canManageInvitation("OWNER", "ADMIN"), true);
  assert.equal(canManageInvitation("ADMIN", "MANAGER"), true);
  assert.equal(canManageInvitation("ADMIN", "VIEWER"), true);
  assert.equal(canManageInvitation("OWNER", "OWNER"), false);
});
