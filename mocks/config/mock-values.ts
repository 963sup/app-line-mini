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
