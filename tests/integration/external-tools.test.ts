import { once } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  coordinates,
  distanceInKm,
} from '../../src/infrastructure/integrations/google-maps/coordinates.ts'
import { distanceMap } from '../../src/infrastructure/integrations/google-maps/distance-map.server.ts'
import { forecast } from '../../src/infrastructure/integrations/cwa/forecast.server.ts'
import { recognize } from '../../src/infrastructure/integrations/openai/contract/recognition.server.ts'
import { serveRecognition } from '../../src/routes/api/handlers/contract/recognition/recognition.http.server.ts'
import { serveDistanceMap } from '../../src/infrastructure/integrations/google-maps/distance.http.server.ts'
import { serveForecast } from '../../src/infrastructure/integrations/cwa/climate.http.server.ts'

test('三個工具使用伺服器金鑰，並把上游資料轉為頁面結果', async (t) => {
  for (const key of ['CWA_API_KEY', 'OPENAI_API_KEY', 'GOOGLE_MAPS_API_KEY']) {
    const original = process.env[key]
    process.env[key] = 'test-placeholder'
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  const document = { title: '合約', partyA: '甲', partyB: '乙', terms: '', items: [] }
  const time = [
    {
      startTime: '2026-12-04 06:00:00',
      endTime: '2026-12-04 18:00:00',
      parameter: { parameterName: '晴' },
    },
  ]
  t.mock.method(globalThis, 'fetch', async (input: URL | string, init?: RequestInit) => {
    const url = new URL(input)
    if (url.hostname === 'opendata.cwa.gov.tw') {
      assert.equal(url.searchParams.get('Authorization'), 'test-placeholder')
      assert.equal(url.searchParams.get('locationName'), '臺北市')
      return Response.json({
        records: { location: [{ weatherElement: [{ elementName: 'Wx', time }] }] },
      })
    }
    if (url.hostname === 'api.openai.com') {
      assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer test-placeholder')
      const body = JSON.parse(String(init?.body))
      assert.equal(body.store, false)
      assert.equal(body.text.format.strict, true)
      assert.equal(body.text.format.type, 'json_schema')
      assert.match(body.input[0].content[1].image_url, /^data:image\/png;base64,/)
      return Response.json({
        status: 'completed',
        output: [{ content: [{ type: 'output_text', text: JSON.stringify(document) }] }],
      })
    }
    assert.equal(url.hostname, 'maps.googleapis.com')
    assert.deepEqual(url.searchParams.getAll('markers'), ['label:A|25,121', 'label:B|26,121'])
    return new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/png' } })
  })
  assert.equal((await forecast('臺北市'))[0].weather, '晴')
  assert.deepEqual(
    await recognize(new File(['sample'], 'sample.png', { type: 'image/png' })),
    document,
  )
  assert.equal(
    (await distanceMap('25,121', '26,121')).headers.get('cache-control'),
    'private, no-store',
  )
  assert.equal(coordinates('91,121'), undefined)
  assert.equal(coordinates(',121'), undefined)
  assert.ok(Math.abs(distanceInKm([25, 121], [26, 121]) - 111.195) < 0.01)
})

test('取消訊號與操作逾時均可中止上游請求', async (t) => {
  const { upstream } = await import('../../src/infrastructure/http/request/upstream.server.ts')
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    const signal = init.signal!
    signal.throwIfAborted()
    return new Promise<Response>((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  })
  // 原生逾時計時器不持有 Node 事件迴圈，保留測試等待的期限。
  const timer = setTimeout(() => {}, 2000)
  t.after(() => clearTimeout(timer))
  const caller = new AbortController()
  await assert.rejects(upstream('https://example.test', { signal: caller.signal }, undefined, 5), {
    name: 'TimeoutError',
  })
  const waiting = upstream('https://example.test', { signal: caller.signal })
  caller.abort()
  await assert.rejects(waiting, { name: 'AbortError' })
})

test('合約辨識、地圖及預報將 HTTP 呼叫者取消傳給上游', async (t) => {
  for (const key of ['OPENAI_API_KEY', 'GOOGLE_MAPS_API_KEY', 'CWA_API_KEY']) {
    const original = process.env[key]
    process.env[key] = 'test-placeholder'
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  const form = new FormData()
  form.set('document', new File(['sample'], 'sample.png', { type: 'image/png' }))
  for (const handle of [
    (signal: AbortSignal) =>
      serveRecognition(
        new Request('https://fixture.test', { method: 'POST', body: form, signal }),
        recognize,
      ),
    (signal: AbortSignal) =>
      serveDistanceMap(new Request('https://fixture.test?a=25,121&b=26,121', { signal })),
    (signal: AbortSignal) =>
      serveForecast(new Request('https://fixture.test?county=臺北市', { signal })),
  ]) {
    const caller = new AbortController()
    const fetch = t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
      const signal = init.signal!
      assert.equal(signal.aborted, false)
      caller.abort()
      signal.throwIfAborted()
      throw new Error('HTTP cancellation did not reach upstream')
    })
    await assert.rejects(handle(caller.signal), { name: 'AbortError' })
    assert.equal(fetch.mock.callCount(), 1)
    fetch.mock.restore()
  }
})

test('CWA 預報拒絕不符合資料契約的上游回應', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      records: {
        location: [{ weatherElement: [{ elementName: 'Wx', time: [{ parameter: {} }] }] }],
      },
    }),
  )
  const previousKey = process.env.CWA_API_KEY
  process.env.CWA_API_KEY = 'test-placeholder'
  t.after(() => {
    if (previousKey === undefined) delete process.env.CWA_API_KEY
    else process.env.CWA_API_KEY = previousKey
  })
  await assert.rejects(forecast('臺北市'), { name: 'ValiError' })
})

test('辨識拒絕未完成或含拒答的回應，即使其中有可解析的 JSON', async () => {
  const { readStructuredOutput } =
    await import('../../src/infrastructure/integrations/openai/request.server.ts')
  const content = [{ type: 'output_text', text: '{}' }]
  await assert.rejects(
    readStructuredOutput(Response.json({ status: 'incomplete', output: [{ content }] })),
  )
  await assert.rejects(
    readStructuredOutput(
      Response.json({
        status: 'completed',
        output: [{ content: [...content, { type: 'refusal' }] }],
      }),
    ),
  )
})

test('串流資料依實讀位元組判定容量，恰好上限保留全部內容', async () => {
  const { readBoundedBody } =
    await import('../../src/infrastructure/http/request/bounded-body.server.ts')
  const make = () => new Request('https://example.test', { method: 'POST', body: '一二' })
  assert.deepEqual(await readBoundedBody(make(), 6), Buffer.from('一二'))
  assert.equal(await readBoundedBody(make(), 5), null)
})

test('upstream keeps native status, cancels discarded bodies and never retries a write', async (t) => {
  const { upstream, upstreamResponse } =
    await import('../../src/infrastructure/http/request/upstream.server.ts')
  let calls = 0,
    cancelled = 0
  t.mock.method(globalThis, 'fetch', async (_url: unknown, init: RequestInit) => {
    calls++
    assert.equal(init.redirect, 'error')
    assert.ok(init.signal)
    return new Response(
      new ReadableStream({
        cancel() {
          cancelled++
        },
      }),
      { status: 503 },
    )
  })
  await assert.rejects(
    upstream('https://example.test', { method: 'POST', redirect: 'follow', body: '{}' }),
    (error) => error === 503,
  )
  assert.equal(calls, 1)
  assert.equal(cancelled, 1)
  const raw = await upstreamResponse('https://example.test')
  assert.equal(raw.status, 503)
  assert.equal(raw.bodyUsed, false)
  await raw.body!.cancel()
  assert.equal(cancelled, 2)
  assert.equal(calls, 2)
  await assert.rejects(
    upstream('https://example.test', {}, async (r) => new Error('provider-' + r.status)),
    /provider-503/,
  )
  assert.equal(cancelled, 3)
  assert.equal(calls, 3)
})

test('native upstream forbids redirected credential-bearing calls and aborts stalled response bodies', async (t) => {
  const { createServer } = await import('node:http')
  const { upstream, upstreamResponse } =
    await import('../../src/infrastructure/http/request/upstream.server.ts')
  let redirected = 0
  const server = createServer((request, response) => {
    if (request.url === '/redirect') {
      response.writeHead(307, { location: '/unexpected' })
      response.end()
    } else if (request.url === '/unexpected') {
      redirected++
      response.end()
    } else {
      response.writeHead(200, { 'content-type': 'text/plain' })
      response.write('partial')
    }
  })
  server.listen(0, '127.0.0.1')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const origin = 'http://127.0.0.1:' + address.port
  await assert.rejects(
    upstreamResponse(origin + '/redirect', {
      method: 'POST',
      headers: { authorization: 'Bearer test-only' },
      body: 'example',
    }),
  )
  assert.equal(redirected, 0)
  const caller = new AbortController()
  const response = await upstream(origin + '/stall', { signal: caller.signal }, undefined, 5000)
  caller.abort()
  await assert.rejects(response.text(), { name: 'AbortError' })
  const timed = await upstream(origin + '/stall', {}, undefined, 500)
  await assert.rejects(timed.text())
})
