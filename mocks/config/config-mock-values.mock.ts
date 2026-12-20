import { lineEntries } from '../../src/environments/environment-line.config.ts'

// Public fixtures shared by the local SDK, verifier and offline webhook tools.
export const mockChannelId = lineEntries.full.channelId
export const mockSubject = 'U' + '1'.repeat(32)
export const mockChannelSecret = 'local-webhook-test-secret'
export const userAccessToken = 'local-liff-access-token'

// Keep browser and simulator fixtures deterministic across processes. No real signature.
function mockIdentity(subject: string, name: string, accessToken: string) {
  const claims = { sub: subject, aud: mockChannelId, name, iss: 'https://access.line.me' }
  const bytes = new TextEncoder().encode(JSON.stringify(claims))
  const payload = btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/, '')
  return {
    subject,
    name,
    accessToken,
    claims,
    token: 'eyJhbGciOiAiUlMyNTYifQ.' + payload + '.Zml4dHVyZQ',
  }
}

export const mockIdentities = [
  mockIdentity(mockSubject, 'Local developer', userAccessToken),
  mockIdentity('U' + '2'.repeat(32), 'Local owner', 'local-owner-access-token'),
] as const
export const mockToken = mockIdentities[0].token
export const mockOwnerToken = mockIdentities[1].token

/** Independent synthetic LINE subjects with the familiar local login labels. */
export const mockScopeKey = 'line-mock.test-scope'

/** Selected synthetic LINE subject, shared by the local mock and browser fixtures. */
export const mockLoginSubjectKey = 'line-mock.subject'

export function scopedMockIdentities(scope: string) {
  if (!/^[0-9a-f]{28}$/.test(scope)) throw new Error('Invalid LINE mock test scope')
  return mockIdentities.map(({ name }, index) => {
    const subject = 'Ue2e' + index + scope
    return mockIdentity(subject, name, 'local-test-' + subject)
  })
}

export function scopedMockIdentity(subject: string) {
  const match = /^Ue2e([01])([0-9a-f]{28})$/.exec(subject)
  return match ? scopedMockIdentities(match[2])[Number(match[1])] : undefined
}
