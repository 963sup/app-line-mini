export function tokenInput(input: unknown): { idToken: string } {
  if (!input || typeof input !== 'object' || !('idToken' in input) ||
      typeof input.idToken !== 'string' || !input.idToken.trim() || input.idToken.length > 8192) {
    throw new Error('需要有效的 ID token')
  }
  return { idToken: input.idToken }
}
