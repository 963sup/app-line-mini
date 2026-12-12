import assert from 'node:assert/strict'
import test from 'node:test'
import { HTTPFetchError } from '@line/bot-sdk'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { adminApp } from '../../src/infrastructure/integrations/firebase/admin/app.server.ts'
import { firebaseServerEnvironment } from '../../src/infrastructure/integrations/firebase/server/environment.server.ts'
import { isAuthoritativeSnapshot } from '../../src/infrastructure/integrations/firebase/client/firestore/snapshot-authority.ts'
import {
  acceptedLineRetry,
  linePushFailure,
  lineRetryKeyLifetimeMs,
  lineRetryWindowMs,
} from '../../src/infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { downloadConversationContent } from '../../src/infrastructure/integrations/line/messaging/group/conversation-content.server.ts'

const keys = [
  'FIREBASE_AUTH_EMULATOR_HOST',
  'FIRESTORE_EMULATOR_HOST',
  'FIREBASE_STORAGE_EMULATOR_HOST',
  'FIREBASE_PROJECT_ID',
  'FIREBASE_STORAGE_BUCKET',
  'VERCEL',
  'VERCEL_ENV',
  'GCP_WORKLOAD_IDENTITY_PROVIDER',
  'GCP_SERVICE_ACCOUNT_EMAIL',
] as const

function isolatedEnvironment(t: import('node:test').TestContext) {
  const original = keys.map((key) => [key, process.env[key]] as const)
  for (const key of keys) delete process.env[key]
  t.after(() => {
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
}

test('Firebase target is all-or-none, loopback-only, and fail-closed on deployed federation', (t) => {
  isolatedEnvironment(t)
  assert.deepEqual(firebaseServerEnvironment(), {
    mode: 'ambient',
    projectId: 'app-line-mini',
    bucket: 'app-line-mini.firebasestorage.app',
  })
  for (const key of keys.slice(0, 3)) {
    process.env[key] = '127.0.0.1:8080'
    assert.throws(firebaseServerEnvironment, /模擬器必須同時/)
    delete process.env[key]
  }
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199'
  assert.equal(firebaseServerEnvironment().mode, 'emulator')
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:65536'
  assert.throws(firebaseServerEnvironment, /loopback/)
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199'
  process.env.VERCEL = '1'
  assert.throws(firebaseServerEnvironment, /禁止連接/)
  for (const key of keys.slice(0, 3)) delete process.env[key]
  assert.throws(firebaseServerEnvironment, /聯合身分設定/)
  process.env.GCP_WORKLOAD_IDENTITY_PROVIDER =
    'projects/123/locations/global/workloadIdentityPools/test/providers/vercel'
  process.env.GCP_SERVICE_ACCOUNT_EMAIL = 'test@example.iam.gserviceaccount.com'
  assert.equal(firebaseServerEnvironment().mode, 'federated')
})

test('SDK client reuse pins validated configuration and never silently changes provider target', async (t) => {
  isolatedEnvironment(t)
  process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
  process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
  process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9199'
  const app = adminApp()
  try {
    assert.equal(adminApp(), app)
    process.env.FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9200'
    assert.throws(adminApp, /設定已變更/)
    for (const key of keys.slice(0, 3)) delete process.env[key]
    assert.throws(adminApp, /設定已變更/)
  } finally {
    await deleteApp(app)
  }
  // Native app is initialized but no Google service is called.
  const ambient = initializeApp({ projectId: 'app-line-mini' }, 'admin-app-line-mini')
  try {
    process.env.VERCEL = '1'
    process.env.GCP_WORKLOAD_IDENTITY_PROVIDER =
      'projects/123/locations/global/workloadIdentityPools/test/providers/vercel'
    process.env.GCP_SERVICE_ACCOUNT_EMAIL = 'test@example.iam.gserviceaccount.com'
    assert.throws(adminApp, /聯合身分接線不存在/)
  } finally {
    await deleteApp(ambient)
  }
})

test('only server-confirmed snapshots can publish data', () => {
  for (const fromCache of [true, false])
    for (const hasPendingWrites of [true, false])
      assert.equal(
        isAuthoritativeSnapshot({ fromCache, hasPendingWrites }),
        !fromCache && !hasPendingWrites,
      )
})

test('LINE retry acceptance requires a nonempty platform receipt and the original attempt', () => {
  const failure = (status: number, accepted?: string) =>
    new HTTPFetchError('fixture', {
      status,
      statusText: '',
      headers: new Headers(
        accepted === undefined ? {} : { 'x-line-accepted-request-id': accepted },
      ),
      body: '',
    })
  assert.equal(lineRetryKeyLifetimeMs, 86_400_000)
  assert.equal(lineRetryWindowMs, 86_340_000)
  for (const value of [undefined, '', ' '])
    assert.equal(acceptedLineRetry(failure(409, value)), false)
  assert.equal(acceptedLineRetry(failure(409, 'receipt')), true)
  assert.equal(acceptedLineRetry(failure(503, 'receipt')), false)
  assert.equal(linePushFailure(failure(409, 'receipt'), false).accepted, false)
  assert.equal(linePushFailure(failure(409, 'receipt'), true).accepted, true)
  for (const status of [408, 429, 500, 503])
    assert.equal(linePushFailure(failure(status), true).retryable, true)
  for (const status of [400, 401, 403, 409])
    assert.equal(linePushFailure(failure(status), true).retryable, false)
  assert.equal(linePushFailure(new Error('unknown transport'), true).retryable, true)
})

test('LINE native media endpoint uses one bounded request and preserves provider-specific outcomes', async (t) => {
  const previous = process.env.LINE_CHANNEL_ACCESS_TOKEN
  process.env.LINE_CHANNEL_ACCESS_TOKEN = 'fixture-token'
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN
    else process.env.LINE_CHANNEL_ACCESS_TOKEN = previous
  })
  let status = 200,
    cancelled = 0,
    calls = 0
  t.mock.method(globalThis, 'fetch', async (input: URL | string, init: RequestInit) => {
    calls++
    assert.match(String(input), /\/v2\/bot\/message\/fixture%2Fid\/content$/)
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer fixture-token')
    assert.equal(init.redirect, 'error')
    assert.ok(init.signal)
    return new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array([1, 2, 3]))
          if (status === 200) controller.close()
        },
        cancel() {
          cancelled++
        },
      }),
      { status },
    )
  })
  assert.deepEqual(await downloadConversationContent('fixture/id', 3), Buffer.from([1, 2, 3]))
  assert.equal(await downloadConversationContent('fixture/id', 2), null)
  for (const value of [404, 410]) {
    status = value
    assert.equal(await downloadConversationContent('fixture/id'), null)
  }
  status = 403
  assert.deepEqual(await downloadConversationContent('fixture/id'), { blocked: 403 })
  for (const value of [202, 408, 409, 429, 503]) {
    status = value
    await assert.rejects(downloadConversationContent('fixture/id'))
  }
  assert.equal(calls, 10)
  assert.equal(cancelled, 8)
})

test('WIF rejects expired or absent access tokens without a credential fallback', async (t) => {
  const { IdentityPoolClient } = await import('google-auth-library')
  const { workloadIdentity } =
    await import('../../src/infrastructure/integrations/firebase/server/workload-identity.server.ts')
  let expiry = Date.now() - 1000
  let token: string | null = 'fixture-access-token'
  t.mock.method(
    IdentityPoolClient.prototype,
    'getAccessToken',
    async function (this: InstanceType<typeof IdentityPoolClient>) {
      this.credentials.expiry_date = expiry
      return { token }
    },
  )
  const { credential } = workloadIdentity({
    projectId: 'fixture-project',
    provider: 'projects/123/locations/global/workloadIdentityPools/test/providers/vercel',
    serviceAccountId: 'fixture@example.iam.gserviceaccount.com',
  })
  await assert.rejects(credential.getAccessToken(), /未取得有效/)
  expiry = Date.now() + 60_000
  token = null
  await assert.rejects(credential.getAccessToken(), /未取得有效/)
  token = 'fixture-access-token'
  const result = await credential.getAccessToken()
  assert.equal(result.access_token, token)
  assert.ok(result.expires_in > 0 && result.expires_in <= 60)
})
