import { manageFirebaseSession } from '../../src/contexts/governance/adapters/inbound/http/iam/identity/firebase-session.http.server.ts'
import { expect, it, vi } from 'vitest'
import { receiveLineLogin } from '../../src/contexts/governance/adapters/inbound/http/iam/identity/line-login.http.server.ts'
import { receiveMiniAppIdentity } from '../../src/contexts/governance/adapters/inbound/telegram/telegram-mini-app.server.ts'
import { readBoundedBody } from '../../src/infrastructure/http/request/http-bounded-body.server.ts'
import { configuredMiniAppVerifier } from '../../src/infrastructure/integrations/telegram/telegram-mini-app.server.ts'
import { exchangeLineLogin } from '../../src/contexts/governance/application/iam-exchange-line-credential.command.ts'
import { registeredLineIdentity } from '../../src/contexts/governance/application/iam-registered-line-identity.service.ts'
import {
  removeProfileWithIdentity,
  retryIdentityDeletionJobs,
} from '../../src/contexts/governance/application/iam-delete-firebase-identity.command.ts'

const auth = vi.hoisted(() => ({
  verifyFirebaseSessionCookie: vi.fn(),
  verifyFirebaseIdToken: vi.fn(),
  createFirebaseSessionCookie: vi.fn(),
  revokeFirebaseSessions: vi.fn(),
}))
vi.mock(
  '../../src/infrastructure/integrations/firebase-admin/auth/firebase-admin-identity.server.ts',
  () => auth,
)
vi.mock(
  '../../src/contexts/governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts',
  () => ({
    readIdentityProfile: () => Promise.resolve({ exists: true, displayName: 'A' }),
  }),
)

const origin = 'https://fixture.invalid'
const login = (from = origin) =>
  new Request(origin, {
    method: 'POST',
    headers: { origin: from },
    body: JSON.stringify({ idToken: 'credential' }),
  })
it('LINE exchange rechecks a disabled account and rejects a foreign origin before verification', async () => {
  const verify = vi.fn(() => Promise.resolve({ subject: 'source' }))
  const binding = () => Promise.resolve({ state: 'registered' as const, uid: 'a' })
  const mint = vi.fn(() => Promise.resolve('issued'))
  let enabled = true
  const account = registeredLineIdentity({
    binding,
    profile: () => Promise.resolve({ exists: true }),
    enabled: () => Promise.resolve(enabled),
    customToken: mint,
    verifyIdToken: vi.fn(),
  })
  const exchange = (token: string) =>
    exchangeLineLogin(token, undefined, {
      verify,
      binding,
      enroll: vi.fn(),
      token: account.tokenForBoundUid,
    })
  expect((await receiveLineLogin(login('https://other.invalid'), exchange)).status).toBe(403)
  expect(verify).not.toHaveBeenCalled()
  expect(await (await receiveLineLogin(login(), exchange)).json()).toEqual({
    customToken: 'issued',
  })
  enabled = false
  expect((await receiveLineLogin(login(), exchange)).status).toBe(403)
  expect(mint).toHaveBeenCalledExactlyOnceWith('a')
})

it('session creation fails closed on provider refusal and invalid origins', async () => {
  auth.verifyFirebaseIdToken.mockResolvedValue({ uid: 'a' })
  auth.createFirebaseSessionCookie.mockResolvedValue(undefined)
  expect((await manageFirebaseSession(login('https://other.invalid'))).status).toBe(403)
  expect(auth.verifyFirebaseIdToken).not.toHaveBeenCalled()
  const response = await manageFirebaseSession(login())
  expect(response.status).toBe(401)
  expect(response.headers.has('set-cookie')).toBe(false)
  expect(auth.createFirebaseSessionCookie).toHaveBeenCalledTimes(1)
})

it('local sign-out clears only this cookie and an invalid scope never revokes', async () => {
  const local = await manageFirebaseSession(
    new Request(origin, { method: 'DELETE', headers: { origin } }),
  )
  expect(local.status).toBe(204)
  expect(local.headers.get('set-cookie')).toContain('Max-Age=0')
  const invalid = await manageFirebaseSession(
    new Request(origin, { method: 'DELETE', headers: { origin, 'x-session-scope': 'other' } }),
  )
  expect(invalid.status).toBe(400)
  expect(invalid.headers.has('set-cookie')).toBe(false)
  expect(auth.revokeFirebaseSessions).not.toHaveBeenCalled()
})

it('failed removal commit schedules no external call and a later delivery retry uses its own attempt', async () => {
  const report = vi.fn()
  const delivery = {
    claim: vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2),
    deleteIdentity: vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(undefined),
    retry: vi.fn(),
    complete: vi.fn(),
  }
  await expect(
    removeProfileWithIdentity('a', () => Promise.reject(new Error('aborted')), delivery, report),
  ).rejects.toThrow('aborted')
  expect(delivery.claim).not.toHaveBeenCalled()
  expect(await removeProfileWithIdentity('a', () => Promise.resolve(true), delivery, report)).toBe(
    true,
  )
  expect(delivery.retry).toHaveBeenCalledExactlyOnceWith('a', 1)
  expect(delivery.complete).not.toHaveBeenCalled()
  expect(await retryIdentityDeletionJobs(() => Promise.resolve(['a']), delivery, report)).toBe(0)
  expect(delivery.complete).toHaveBeenCalledExactlyOnceWith('a', 2)
  expect(report).toHaveBeenCalledTimes(1)
})

it('Telegram identity discloses only a fresh verified link status', async () => {
  const raw =
    'auth_date=1800000000&user=%7B%22id%22%3A456%7D&hash=88995bb2dce68dbb1d548cbad16d88e97a9d304001296e325f6456d2b10578e7'
  const linked = vi.fn(() => Promise.resolve(true))
  const verify = configuredMiniAppVerifier('123:synthetic')
  const call = (body: string) =>
    receiveMiniAppIdentity(
      new Request(origin, {
        method: 'POST',
        headers: { 'content-type': 'text/plain', 'x-telegram-link-status': '1' },
        body,
      }),
      { read: readBoundedBody, linked, verify },
    )
  const clock = vi.spyOn(Date, 'now').mockReturnValue(1800000300000)
  try {
    expect(await (await call(raw)).json()).toEqual({ linked: true })
    expect((await call(raw.replace('456', '999'))).status).toBe(401)
    clock.mockReturnValue(1800000301000)
    expect((await call(raw)).status).toBe(401)
    expect(linked).toHaveBeenCalledExactlyOnceWith('123', '456')
  } finally {
    clock.mockRestore()
  }
})

it('counts optional registration chat lookup separately and only for an unbound subject', async () => {
  const chat = vi.fn(() => Promise.resolve('@example'))
  const prompt = await receiveLineLogin(
    login(),
    () => Promise.resolve({ status: 'forbidden', canRegister: true }),
    chat,
  )
  expect(prompt.status).toBe(403)
  expect(await prompt.json()).toMatchObject({ canRegister: true, basicId: '@example' })
  expect(prompt.headers.get('server-timing')).toContain('line_chat;dur=')
  await receiveLineLogin(
    login(),
    () => Promise.resolve({ status: 'forbidden', canRegister: false }),
    chat,
  )
  expect(chat).toHaveBeenCalledTimes(1)
})
