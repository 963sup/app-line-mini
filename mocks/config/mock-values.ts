import { lineEntries } from '../../src/environments/line.ts'

// Public fixtures shared by the local SDK, verifier and offline webhook tools.
export const mockChannelId = lineEntries.full.channelId
export const mockToken =
  'eyJhbGciOiAiUlMyNTYifQ.eyJzdWIiOiAiVTExMTExMTExMTExMTExMTExMTExMTExMTExMTExMTExIiwgImF1ZCI6ICJsb2NhbC1sb2dpbi1jaGFubmVsIiwgIm5hbWUiOiAiTG9jYWwgZGV2ZWxvcGVyIiwgImlzcyI6ICJodHRwczovL2FjY2Vzcy5saW5lLm1lIn0.Zml4dHVyZQ'
export const mockSubject = 'U' + '1'.repeat(32)
export const mockChannelSecret = 'local-webhook-test-secret'
export const userAccessToken = 'local-liff-access-token'
export const mockOwnerToken =
  'eyJhbGciOiAiUlMyNTYifQ.eyJzdWIiOiAiVTIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyIiwgImF1ZCI6ICJsb2NhbC1sb2dpbi1jaGFubmVsIiwgIm5hbWUiOiAiTG9jYWwgb3duZXIiLCAiaXNzIjogImh0dHBzOi8vYWNjZXNzLmxpbmUubWUifQ.Zml4dHVyZQ'

export const mockIdentities = [
  { subject: mockSubject, name: 'Local developer', token: mockToken, accessToken: userAccessToken },
  {
    subject: 'U' + '2'.repeat(32),
    name: 'Local owner',
    token: mockOwnerToken,
    accessToken: 'local-owner-access-token',
  },
] as const

/** Independent synthetic LINE subjects with the familiar local login labels. */
export const mockScopeKey = 'line-mock.test-scope'

/** Selected synthetic LINE subject, shared by the local mock and browser fixtures. */
export const mockLoginSubjectKey = 'line-mock.subject'

export function scopedMockIdentities(scope: string) {
  if (!/^[0-9a-f]{28}$/.test(scope)) throw new Error('Invalid LINE mock test scope')
  return mockIdentities.map(({ name }, index) => {
    const subject = 'Ue2e' + index + scope
    const claims = btoa(
      JSON.stringify({ sub: subject, aud: mockChannelId, name, iss: 'https://access.line.me' }),
    )
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
    return {
      name,
      subject,
      token: 'eyJhbGciOiAiUlMyNTYifQ.' + claims + '.Zml4dHVyZQ',
      accessToken: 'local-test-' + subject,
    }
  })
}

export function scopedMockIdentity(subject: string) {
  const match = /^Ue2e([01])([0-9a-f]{28})$/.exec(subject)
  return match ? scopedMockIdentities(match[2]!)[Number(match[1])] : undefined
}
