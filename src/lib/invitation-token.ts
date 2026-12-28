export function isValidInvitationToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{40,60}$/.test(token);
}
