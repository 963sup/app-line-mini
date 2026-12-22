import { afterEach, expect, it, vi } from 'vitest'

const loaded = vi.fn()
vi.mock('@/interfaces/app/i18n/i18n-locale.model', () => ({}))

vi.mock('@/interfaces/app/i18n/generated/messages.js', () => ({}))
vi.mock('@/interfaces/app/i18n/generated/runtime.js', () => ({ getLocale: () => 'en' }))
vi.mock('../../src/infrastructure/integrations/firebase/client/auth/firebase-auth.browser', () => ({
  signOut: vi.fn(),
  firebaseAuth: () => ({ currentUser: null, authStateReady: () => Promise.resolve() }),
}))
afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  loaded.mockClear()
  vi.doUnmock('@line/liff')
})
it.each([
  ['Web', '', '', 0],
  ['Telegram', '', '#tgWebAppData=example', 0],
  ['Telegram with LINE hint', '?lineEntry=full', '#tgWebAppVersion=8', 0],
  ['LINE callback', '?code=a&state=b', '', 1],
] as const)('%s only loads its own SDK and probes once', async (_, search, hash, imports) => {
  vi.stubGlobal('__FIREBASE_LOCAL__', false)
  vi.doMock('@line/liff', () => {
    loaded()
    return { default: { isInClient: () => false, isLoggedIn: () => false, init: vi.fn() } }
  })
  vi.stubGlobal('window', { location: { search, hash } })
  vi.stubGlobal('navigator', { userAgent: 'Browser' })
  vi.stubGlobal('sessionStorage', { getItem: () => null })
  const request = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })))
  vi.stubGlobal('fetch', request)
  const { miniAppSession } =
    await import('../../src/interfaces/app/features/iam/identity/iam-mini-app-session.model')
  const first = miniAppSession()
  expect(miniAppSession()).toBe(first)
  expect((await first).state).toBe('login')
  expect(request).toHaveBeenCalledTimes(1)
  expect(loaded).toHaveBeenCalledTimes(imports)
})

it('retries a failed callback without switching entries or granting a session', async () => {
  vi.stubGlobal('__FIREBASE_LOCAL__', false)
  const init = vi.fn().mockRejectedValueOnce(Error('offline')).mockResolvedValue(undefined)
  vi.doMock('@line/liff', () => ({
    default: { init, isLoggedIn: () => false, isInClient: () => false },
  }))
  const location = { search: '?lineEntry=tall', hash: '' }
  vi.stubGlobal('window', { location })
  vi.stubGlobal('navigator', { userAgent: 'Browser' })
  vi.stubGlobal('sessionStorage', { getItem: () => null })
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(null, { status: 204 })))
  const { miniAppSession } =
    await import('../../src/interfaces/app/features/iam/identity/iam-mini-app-session.model')
  await expect(miniAppSession()).rejects.toThrow('offline')
  location.search = ''
  expect((await miniAppSession()).state).toBe('login')
  expect(init).toHaveBeenCalledTimes(2)
  expect(init.mock.calls[1]).toEqual(init.mock.calls[0])
  location.search = '?lineEntry=full'
  await expect(miniAppSession()).rejects.toThrow('LIFF')
  expect(init).toHaveBeenCalledTimes(2)
})
