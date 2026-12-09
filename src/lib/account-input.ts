// Shared validation for account creation and name-based login.
export function validateRegistration(name: string, email: string, password: string, confirmation: string): string | null {
  if (name.length < 2 || name.length > 80 || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return "Enter your name, a valid email, and a password of at least 8 characters.";
  }
  if (password !== confirmation) return "The passwords do not match.";
  return null;
}

// A name may belong to several farmers; never select an ambiguous match.
export function selectLoginMatch<T extends { passwordHash: string | null }>(
  candidates: T[], password: string, verify: (password: string, hash: string) => boolean,
): T | undefined {
  if (candidates.length > 20) return undefined;
  const matches = candidates.filter(candidate => candidate.passwordHash && verify(password, candidate.passwordHash));
  return matches.length === 1 ? matches[0] : undefined;
}
