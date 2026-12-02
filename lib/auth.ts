export function isAllowedEmail(email: string | undefined, allowed: string): boolean {
  if (!email) return false;
  const target = allowed.trim().toLowerCase();
  if (!target) return false;
  return email.trim().toLowerCase() === target;
}
