import { receiveMaintenanceRequest } from '../../src/adapters/in/maintenance.server.ts'
import { runMaintenanceSweep } from '../../src/infrastructure/execution/poll.server.ts'
import type { TestContext } from 'node:test'
import assert from 'node:assert/strict'
import test from 'node:test'
import { HTTPFetchError } from '@line/bot-sdk'
import { deleteApp, initializeApp } from 'firebase-admin/app'
import { adminApp } from '../../src/infrastructure/integrations/firebase-admin/app.server.ts'
import { firebaseServerEnvironment } from '../../src/infrastructure/integrations/firebase-admin/environment.server.ts'
import { isAuthoritativeSnapshot } from '../../src/infrastructure/integrations/firebase/client/firestore/snapshot-authority.ts'
import {
  acceptedLineRetry,
  deliveryRetryKey,
  linePushFailure,
  lineRetryKeyLifetimeMs,
  lineRetryWindowMs,
} from '../../src/infrastructure/integrations/line/messaging/delivery/retry-protocol.server.ts'
import { downloadConversationContent } from '../../src/infrastructure/integrations/line/messaging/group/conversation-content.server.ts'
import { parseConversationMedia } from '../../src/infrastructure/integrations/openai/conversation-media.server.ts'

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
  'OPENAI_API_KEY',
] as const

function isolatedEnvironment(t: TestContext) {
  const original = keys.map((key) => [key, process.env[key]] as const)
  for (const key of keys) delete process.env[key]
  t.after(() => {
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
}

void test('Firebase target is all-or-none, loopback-only, and fail-closed on deployed federation', (t) => {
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

void test('SDK client reuse pins validated configuration and never silently changes provider target', async (t) => {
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

void test('only server-confirmed snapshots can publish data', () => {
  for (const fromCache of [true, false])
    for (const hasPendingWrites of [true, false])
      assert.equal(
        isAuthoritativeSnapshot({ fromCache, hasPendingWrites }),
        !fromCache && !hasPendingWrites,
      )
})

void test('LINE retry acceptance requires a nonempty platform receipt and the original attempt', () => {
  const failure = (status: number, accepted?: string) =>
    new HTTPFetchError('fixture', {
      status,
      statusText: '',
      headers: new Headers(
        accepted === undefined ? {} : { 'x-line-accepted-request-id': accepted },
      ),
      body: '',
    })
  // Existing review identities and pending outbox keys must survive changes to the adapter.
  assert.equal(deliveryRetryKey(['trial', 'bot', 'event']), '901c6ed6-235e-4901-8e32-d37970df0215')
  assert.equal(
    deliveryRetryKey(['conversation-digest', 'policy', '1']),
    'c2af18b0-86f5-4493-83f6-0fea825e6421',
  )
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

void test('LINE native media endpoint uses one bounded request and preserves provider-specific outcomes', async (t) => {
  const previous = process.env.LINE_CHANNEL_ACCESS_TOKEN
  process.env.LINE_CHANNEL_ACCESS_TOKEN = 'fixture-token'
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN
    else process.env.LINE_CHANNEL_ACCESS_TOKEN = previous
  })
  let status = 200,
    cancelled = 0,
    calls = 0
  t.mock.method(globalThis, 'fetch', (input: URL | string, init: RequestInit) =>
    Promise.try(() => {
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
    }),
  )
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

void test('WIF rejects expired or absent access tokens without a credential fallback', async (t) => {
  const { IdentityPoolClient } = await import('google-auth-library')
  const { workloadIdentity } =
    await import('../../src/infrastructure/integrations/firebase-admin/workload-identity.server.ts')
  let expiry = Date.now() - 1000
  let token: string | null = 'fixture-access-token'
  t.mock.method(
    IdentityPoolClient.prototype,
    'getAccessToken',
    function (this: InstanceType<typeof IdentityPoolClient>) {
      return Promise.try(() => {
        this.credentials.expiry_date = expiry
        return { token }
      })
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

void test('runtime LINE client preserves native method, credential, retry identity and acceptance evidence', async (t) => {
  const { runtimeMessagingClient, verifyRuntimeBotDestination } =
    await import('../../src/infrastructure/integrations/line/messaging/runtime-client.server.ts')
  const previous = process.env.LINE_CHANNEL_ACCESS_TOKEN
  process.env.LINE_CHANNEL_ACCESS_TOKEN = 'fixture-runtime-token'
  t.after(() => {
    if (previous === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN
    else process.env.LINE_CHANNEL_ACCESS_TOKEN = previous
  })
  const key = '123e4567-e89b-12d3-a456-426614174000'
  const messages = [{ type: 'text' as const, text: 'fixture' }]
  const requests: Array<{ path: string; retry: string | null; body: unknown }> = []
  let status = 200
  let cancelled = 0
  let info: unknown = { userId: 'fixture-bot' }
  const fetch = t.mock.method(globalThis, 'fetch', (input: URL | string, init: RequestInit) =>
    Promise.try(() => {
      const path = new URL(input).pathname
      const headers = new Headers(init.headers)
      assert.equal(headers.get('authorization'), 'Bearer fixture-runtime-token')
      assert.equal(init.redirect, 'error')
      assert.ok(init.signal)
      if (path === '/v2/bot/info') {
        assert.equal(init.method ?? 'GET', 'GET')
        return Response.json(info)
      }
      assert.equal(init.method, 'POST')
      assert.equal(headers.get('content-type'), 'application/json')
      requests.push({
        path,
        retry: headers.get('x-line-retry-key'),
        body: JSON.parse(
          typeof init.body === 'string' ? init.body : assert.fail('Expected a JSON string'),
        ),
      })
      return new Response(
        new ReadableStream({
          cancel() {
            cancelled++
          },
        }),
        {
          status,
          headers: {
            'x-line-request-id': 'fixture-request',
            'x-line-accepted-request-id': 'fixture-accepted',
            'x-private': 'must-not-expose',
          },
        },
      )
    }),
  )
  const client = runtimeMessagingClient()
  await client.pushMessage({ to: 'fixture-user', messages }, key)
  await client.multicast({ to: ['fixture-user'], messages }, key)
  status = 202
  await client.narrowcast({ messages }, key)
  status = 200
  await client.broadcast({ messages }, key)
  await client.replyMessage({ replyToken: 'fixture-reply', messages })
  await client.markMessagesAsReadByToken({ markAsReadToken: 'fixture-read' })
  assert.deepEqual(
    requests.map(({ path, retry }) => [path, retry]),
    [
      ['/v2/bot/message/push', key],
      ['/v2/bot/message/multicast', key],
      ['/v2/bot/message/narrowcast', key],
      ['/v2/bot/message/broadcast', key],
      ['/v2/bot/message/reply', null],
      ['/v2/bot/chat/markAsRead', null],
    ],
  )
  assert.equal(cancelled, 6)
  assert.throws(() => client.pushMessage({ to: 'fixture-user', messages }, ''), /固定 UUID/)
  assert.equal(fetch.mock.callCount(), 6)
  status = 409
  await assert.rejects(client.pushMessage({ to: 'fixture-user', messages }, key), (error) => {
    assert.ok(error instanceof HTTPFetchError)
    assert.equal(acceptedLineRetry(error), true)
    assert.equal(error.headers.get('x-private'), null)
    assert.equal(error.body, '')
    return true
  })
  status = 503
  await assert.rejects(
    client.broadcast({ messages }, key),
    (error) => error instanceof HTTPFetchError && error.status === 503,
  )
  assert.equal(cancelled, 8)
  assert.deepEqual(await client.getBotInfo(), { userId: 'fixture-bot' })
  await verifyRuntimeBotDestination('fixture-bot')
  await assert.rejects(verifyRuntimeBotDestination('other'), /不一致/)
  info = { userId: '' }
  await assert.rejects(client.getBotInfo(), /格式錯誤/)
  info = { userId: 'x'.repeat(70_000) }
  await assert.rejects(client.getBotInfo(), /超出限制/)
})

void test('runtime LINE reply aborts a stalled native request, without silently retrying', async (t) => {
  const { createServer } = await import('node:http')
  const { runtimeMessagingClient } =
    await import('../../src/infrastructure/integrations/line/messaging/runtime-client.server.ts')
  const previous = process.env.LINE_CHANNEL_ACCESS_TOKEN
  const priorOrigin = process.env.LINE_MOCK_PLATFORM_URL
  let calls = 0
  const streamState = { closed: false }
  const server = createServer((request, response) => {
    calls++
    assert.equal(request.url, '/v2/bot/message/reply')
    assert.equal(request.headers['x-line-retry-key'], undefined)
    request.resume()
    response.on('close', () => {
      streamState.closed = true
    })
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  process.env.LINE_CHANNEL_ACCESS_TOKEN = 'fixture-runtime-token'
  process.env.LINE_MOCK_PLATFORM_URL = 'http://127.0.0.1:' + address.port
  t.after(() => {
    server.closeAllConnections()
    server.close()
    if (previous === undefined) delete process.env.LINE_CHANNEL_ACCESS_TOKEN
    else process.env.LINE_CHANNEL_ACCESS_TOKEN = previous
    if (priorOrigin === undefined) delete process.env.LINE_MOCK_PLATFORM_URL
    else process.env.LINE_MOCK_PLATFORM_URL = priorOrigin
  })
  await assert.rejects(
    runtimeMessagingClient().replyMessage({
      replyToken: 'fixture',
      messages: [{ type: 'text', text: 'fixture' }],
    }),
    { name: 'TimeoutError' },
  )
  const { setTimeout: wait } = await import('node:timers/promises')
  for (let attempt = 0; attempt < 20 && !streamState.closed; attempt++) await wait(20)
  assert.equal(calls, 1)
  assert.equal(streamState.closed, true)
})

void test('附件先驗證格式，再檢查模型憑證；錯置或截短的 RIFF 不得送出', async (t) => {
  isolatedEnvironment(t)
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected provider call'))
  const missing = { blocked: 'missing-credential' }
  const image = (bytes: Buffer) => parseConversationMedia('image', 'sample.png', bytes)
  for (const hex of ['89504e470d0a1a0a', 'ffd8ff', '524946460000000057454250'])
    assert.deepEqual(await image(Buffer.from(hex, 'hex')), missing)
  for (const tag of ['GIF89a', 'RIFFWEBP', 'RIFF0000WAVE', 'ÒIFF0000WEBP'])
    assert.equal(await image(Buffer.from(tag, 'latin1')), null)
  assert.equal(await parseConversationMedia('audio', 'a.wav', Buffer.from('RIFFWAVE')), null)
  assert.deepEqual(
    await parseConversationMedia('audio', 'a.wav', Buffer.from('RIFF0000WAVE')),
    missing,
  )
  assert.equal(fetch.mock.callCount(), 0)
})

void test('Work item previews normalize wrapped cells without accepting invalid rows or truncating large PDFs', async () => {
  const adapter = await import('../../src/adapters/out/integrations/work-item-extraction.server.ts')
  const { workItems } =
    await import('../../src/contexts/resource/contracts/operations/file/extract-work-items.contract.ts')
  const { MissingStructuredOutput } =
    await import('../../src/infrastructure/integrations/openai/request.server.ts')
  const { StorageHttpError } =
    await import('../../src/infrastructure/integrations/firebase-admin/storage/objects.server.ts')
  const parseWorkItems = (raw: unknown) => adapter.parseWorkItems(raw, workItems)
  const extractionFailure = (
    stage: Parameters<typeof adapter.extractionFailure>[0],
    error: unknown,
  ) =>
    adapter.extractionFailure(stage, error, {
      storageStatus: (value) => (value instanceof StorageHttpError ? value.status : undefined),
      missingOutput: (value) => value instanceof MissingStructuredOutput,
    })
  const cell = { name: 'Wall\r\npainting', unit: 'm2', quantity: '1.50' }
  const result = parseWorkItems({ items: Array(200).fill(cell) })
  assert.equal(result.items.length, 200)
  assert.deepEqual(result.items[0], { ...cell, name: 'Wall painting' })
  for (const [items, code] of [
    [Array(201).fill(cell), 'too-many-items'],
    [[{ ...cell, name: '\n' }], 'invalid-output'],
    [[{ ...cell, price: 2 }], 'invalid-output'],
  ] as const) {
    assert.throws(
      () => parseWorkItems({ items }),
      (error: unknown) => extractionFailure('recognition', error) === code,
    )
  }
  for (const [error, code] of [
    [401, 'provider-auth'],
    [429, 'rate-limit'],
    [400, 'pdf-rejected'],
    [503, 'provider-unavailable'],
    [new DOMException('', 'TimeoutError'), 'timeout'],
  ] as const) {
    assert.equal(extractionFailure('recognition', error), code)
  }
  for (const [status, code] of [
    [401, 'storage-denied'],
    [403, 'storage-denied'],
    [404, 'not-found'],
    [503, 'storage'],
  ] as const) {
    const failure = new StorageHttpError(status)
    assert.equal(failure.status, status)
    assert.equal(extractionFailure('storage', failure), code)
  }
  assert.equal(extractionFailure('metadata', new Error()), 'metadata-unavailable')
  assert.equal(extractionFailure('stream', new Error()), 'incomplete-file')
  assert.equal(extractionFailure('storage', 403), 'storage')
  assert.equal(extractionFailure('access', 403), 'access-unavailable')
})

void test('Maintenance credentials gate even initialization and preserve failure counts', async () => {
  const request = new Request('https://example.test/api/internal/retry-repository-events', {
    headers: { authorization: 'Bearer cron' },
  })
  const run = () => Promise.resolve(7)
  for (const secret of [undefined, '', 'Cron']) {
    const denied = await receiveMaintenanceRequest(request, secret, () => assert.fail('dispatched'))
    assert.equal(denied.status, 401)
    assert.equal(denied.headers.get('cache-control'), 'no-store')
  }
  const failed = await receiveMaintenanceRequest(request, 'cron', run)
  assert.equal(failed.status, 503)
  assert.equal(failed.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await failed.json(), { failed: 7 })
})

void test('Independent maintenance jobs settle before digests and bounded sequential delivery', async () => {
  const started: Array<string> = []
  let release!: () => void
  const barrier = new Promise<void>((resolve) => {
    release = resolve
  })
  const job = async (name: string) => {
    started.push(name)
    await barrier
    return 1
  }
  let delivered = 0
  let busy = false
  const jobs = {
    retryEvents: () => job('events'),
    retryWorkflows: () => job('runs'),
    triggerWorkflows: () => job('due'),
    processAppointments: () => job('appointments'),
    retryDeletions: () => job('identity'),
    sendReminders: () => job('reminders'),
    enqueueDigests: () => Promise.resolve(started.push('digests')),
    deliverNext: async () => {
      assert.ok(started.includes('digests'))
      assert.equal(busy, false)
      busy = true
      await Promise.resolve()
      delivered++
      busy = false
      return true
    },
  }
  const sweep = runMaintenanceSweep(jobs)
  assert.deepEqual(started, ['events', 'runs', 'due', 'appointments', 'identity', 'reminders'])
  release()
  assert.equal(await sweep, 6)
  assert.equal(delivered, 20)
  await runMaintenanceSweep({
    ...jobs,
    deliverNext: () => {
      delivered++
      return Promise.resolve(false)
    },
  })
  assert.equal(delivered, 21)
  await assert.rejects(
    runMaintenanceSweep({ ...jobs, retryEvents: () => Promise.reject(new Error('transport')) }),
    /transport/,
  )
  assert.equal(delivered, 21)
  assert.equal(started.filter((task) => task === 'digests').length, 2)
})
