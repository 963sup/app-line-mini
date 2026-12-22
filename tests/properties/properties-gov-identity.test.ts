import { manageFirebaseSession } from '../../src/contexts/governance/adapters/inbound/http/iam/identity/firebase-session.http.server.ts'
import { beforeEach, expect, it, vi } from 'vitest'
import { firebaseSessionPrincipal } from '../../src/bootstrap/operations/account/identity/account-firebase-session.server.ts'
import { registeredLineIdentity } from '../../src/contexts/governance/application/iam-registered-line-identity.service.ts'

const auth = vi.hoisted(() => ({
  verifyFirebaseSessionCookie: vi.fn(),
  verifyFirebaseIdToken: vi.fn(),
  revokeFirebaseSessions: vi.fn(),
  createFirebaseSessionCookie: vi.fn(),
}))
const profile = vi.hoisted(() => vi.fn())

vi.mock(
  '../../src/infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts',
  () => auth,
)
vi.mock(
  '../../src/contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts',
  () => ({
    readIdentityProfile: profile,
  }),
)

beforeEach(() => {
  vi.resetAllMocks()
  auth.verifyFirebaseSessionCookie.mockResolvedValue({ uid: 'a', auth_time: 9 })
  auth.verifyFirebaseIdToken.mockResolvedValue({ uid: 'a', auth_time: 12 })
  auth.createFirebaseSessionCookie.mockResolvedValue('issued')
  profile.mockResolvedValue({ exists: true, displayName: 'A', interfaceLocale: 'en' })
})

function request(body?: object) {
  const origin = 'https://example.org'
  return new Request(origin + '/api/firebase-session', {
    method: body ? 'POST' : 'DELETE',
    headers: {
      origin,
      cookie: 'firebase_session=value',
      authorization: 'Bearer token',
      'x-session-scope': 'all',
    },
    body: body && JSON.stringify(body),
  })
}

it('only a live account can issue or resume a projected session', async () => {
  const issue = await manageFirebaseSession(request({ idToken: 'token' }))
  expect(issue.status).toBe(204)
  expect(issue.headers.get('set-cookie')).toContain('firebase_session=issued')
  const resume = await manageFirebaseSession(request({ resume: true }))
  expect(resume.headers.get('x-session-uid')).toBe('a')
  expect(resume.headers.get('x-account-interface-locale')).toBe('en')
  profile.mockResolvedValue({ exists: false, displayName: 'A' })
  const retry = await manageFirebaseSession(request({ resume: true }))
  expect(retry.headers.get('x-session-present')).toBe('1')
  expect(retry.headers.has('x-session-uid')).toBe(false)
  expect(retry.headers.has('x-account-display-name')).toBe(false)
  expect((await manageFirebaseSession(request({ idToken: 'token' }))).status).toBe(401)
  expect(auth.createFirebaseSessionCookie).toHaveBeenCalledTimes(1)
})

it('a principal needs a live profile while only session projection needs a display name', async () => {
  const line = registeredLineIdentity({
    binding: vi.fn(),
    profile,
    enabled: vi.fn(),
    customToken: vi.fn(),
    verifyIdToken: auth.verifyFirebaseIdToken,
  })
  profile.mockResolvedValue({ exists: true })
  expect(await firebaseSessionPrincipal(request())).toBe('a')
  expect(await line.verifiedFirebaseUid('token')).toBe('a')
  expect((await manageFirebaseSession(request({ idToken: 'token' }))).status).toBe(401)
  expect(auth.createFirebaseSessionCookie).not.toHaveBeenCalled()
  profile.mockResolvedValue({ exists: false })
  expect(await firebaseSessionPrincipal(request())).toBeUndefined()
  expect(await line.verifiedFirebaseUid('token')).toBeUndefined()
})

it('revoke all requires matching live identities before applying the latest authentication time', async () => {
  auth.verifyFirebaseIdToken.mockResolvedValueOnce({ uid: 'b', auth_time: 12 })
  expect((await manageFirebaseSession(request())).status).toBe(401)
  expect(profile).not.toHaveBeenCalled()
  profile.mockResolvedValueOnce({ exists: false })
  expect((await manageFirebaseSession(request())).status).toBe(401)
  expect(auth.revokeFirebaseSessions).not.toHaveBeenCalled()
  expect((await manageFirebaseSession(request())).status).toBe(204)
  expect(auth.revokeFirebaseSessions).toHaveBeenCalledExactlyOnceWith('a', 12)
  auth.verifyFirebaseIdToken.mockResolvedValue({ uid: 'a', auth_time: 3 })
  expect((await manageFirebaseSession(request())).status).toBe(204)
  expect(auth.revokeFirebaseSessions).toHaveBeenLastCalledWith('a', 9)
})

it('guest resume skips provider work and live resume measures verification separately from the profile', async () => {
  const guest = request({ resume: true })
  guest.headers.delete('cookie')
  const empty = await manageFirebaseSession(guest)
  expect(empty.status).toBe(204)
  expect(empty.headers.has('x-session-uid')).toBe(false)
  expect(empty.headers.has('set-cookie')).toBe(false)
  expect(auth.verifyFirebaseSessionCookie).not.toHaveBeenCalled()
  expect(profile).not.toHaveBeenCalled()
  const resumed = await manageFirebaseSession(request({ resume: true }))
  expect(resumed.headers.get('x-session-uid')).toBe('a')
  expect(resumed.headers.get('server-timing')).toMatch(
    /firebase_verify;dur=.+firestore_profile;dur=/,
  )
  expect(resumed.headers.has('set-cookie')).toBe(false)
  expect(profile).toHaveBeenCalledTimes(1)
})
