export function passwordStrength(password) {
  if (!password) return 0

  const length = [...password].length

  if (length < 12 || /^(.)\1+$/u.test(password)) {
    return 1
  }

  const criteria = [
    /[a-z]/.test(password),
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^a-zA-Z0-9\s]/.test(password),
  ].filter(Boolean).length

  if (length >= 16 && criteria >= 3) return 3
  if (criteria >= 3) return 2

  return 1
}
