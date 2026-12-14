const TOKEN_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.[A-Za-z0-9_-]{43}$/

export function validateAccountToken(token) {
  return typeof token === 'string' &&
    TOKEN_PATTERN.test(token)
}

export function readAccountToken(hash) {
  const params = new URLSearchParams(
    hash.replace(/^#/, '')
  )

  const tokens = params.getAll('token')

  if (tokens.length !== 1) return ''

  return validateAccountToken(tokens[0])
    ? tokens[0]
    : ''
}
