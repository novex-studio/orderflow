export type InvitationAcceptanceResult =
  | "EXPIRED"
  | "EMAIL_NOT_VERIFIED"
  | "EMAIL_MISMATCH"
  | "ALREADY_MEMBER"
  | "ACCEPT";

export function evaluateInvitationAcceptance(input: {
  acceptedAt: Date | null;
  expiresAt: Date;
  emailVerified: boolean;
  invitationEmail: string;
  sessionEmail: string;
  alreadyMember: boolean;
  now?: Date;
}): InvitationAcceptanceResult {
  const now = input.now ?? new Date();
  if (input.acceptedAt || input.expiresAt <= now) return "EXPIRED";
  if (!input.emailVerified) return "EMAIL_NOT_VERIFIED";
  if (input.invitationEmail.trim().toLowerCase() !== input.sessionEmail.trim().toLowerCase()) {
    return "EMAIL_MISMATCH";
  }
  if (input.alreadyMember) return "ALREADY_MEMBER";
  return "ACCEPT";
}
