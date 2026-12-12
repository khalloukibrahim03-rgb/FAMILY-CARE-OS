/**
 * Build the app's registered invitation deep link.
 *
 * Invitation tokens are hex strings, but encode the value anyway so this
 * helper remains safe if the token format ever changes.
 */
export function invitationLink(token: string): string {
  return `familycareos://invite?token=${encodeURIComponent(token)}`;
}
