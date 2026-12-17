import { once } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
import { coordinates } from '../../src/core/resource/coordinates.ts'
import { distanceInKm } from '../../src/contexts/repository/domain/location/location.ts'
import {
  distanceMap,
  repositoryMap,
} from '../../src/infrastructure/integrations/google-maps/distance-map.server.ts'
import { forecast } from '../../src/infrastructure/integrations/cwa/forecast.server.ts'

void test('位置服務使用伺服器金鑰，並把上游資料轉為頁面結果', async (t) => {
  for (const key of ['CWA_API_KEY', 'GOOGLE_MAPS_API_KEY']) {
    const original = process.env[key]
    process.env[key] = 'test-placeholder'
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  const time = [
    {
      startTime: '2026-12-04 06:00:00',
      endTime: '2026-12-04 18:00:00',
      parameter: { parameterName: '晴' },
    },
  ]
  t.mock.method(globalThis, 'fetch', (input: URL | string) =>
    Promise.try(() => {
      const url = new URL(input)
      if (url.hostname === 'opendata.cwa.gov.tw') {
        assert.equal(url.searchParams.get('Authorization'), 'test-placeholder')
        assert.equal(url.searchParams.get('locationName'), '臺北市')
        return Response.json({
          records: {
            location: [{ locationName: '臺北市', weatherElement: [{ elementName: 'Wx', time }] }],
          },
        })
      }
      assert.equal(url.hostname, 'maps.googleapis.com')
      assert.deepEqual(url.searchParams.getAll('markers'), ['label:A|25,121', 'label:B|26,121'])
      return new Response(new Uint8Array([1]), { headers: { 'content-type': 'image/png' } })
    }),
  )
  assert.equal((await forecast('臺北市'))[0].weather, '晴')
  assert.equal(
    (await distanceMap('25,121', '26,121')).headers.get('cache-control'),
    'private, no-store',
  )
  assert.equal(coordinates('91,121'), undefined)
  assert.equal(coordinates(',121'), undefined)
  assert.ok(Math.abs(distanceInKm([25, 121], [26, 121]) - 111.195) < 0.01)
})

void test('取消訊號與操作逾時均可中止上游請求', async (t) => {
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

void test('地圖及預報將 HTTP 呼叫者取消傳給上游', async (t) => {
  for (const key of ['GOOGLE_MAPS_API_KEY', 'CWA_API_KEY']) {
    const original = process.env[key]
    process.env[key] = 'test-placeholder'
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  for (const handle of [
    (signal: AbortSignal) => distanceMap('25,121', '26,121', signal),
    (signal: AbortSignal) => forecast('臺北市', signal),
  ]) {
    const caller = new AbortController()
    const fetch = t.mock.method(globalThis, 'fetch', (_url: unknown, init: RequestInit) =>
      Promise.try(() => {
        const signal = init.signal!
        assert.equal(signal.aborted, false)
        caller.abort()
        signal.throwIfAborted()
        throw new Error('HTTP cancellation did not reach upstream')
      }),
    )
    await assert.rejects(handle(caller.signal), { name: 'AbortError' })
    assert.equal(fetch.mock.callCount(), 1)
    fetch.mock.restore()
  }
})

void test('CWA 預報拒絕不符合資料契約的上游回應', async (t) => {
  t.mock.method(globalThis, 'fetch', () =>
    Promise.try(() =>
      Response.json({
        records: {
          location: [
            {
              locationName: '臺北市',
              weatherElement: [{ elementName: 'Wx', time: [{ parameter: {} }] }],
            },
          ],
        },
      }),
    ),
  )
  const previousKey = process.env.CWA_API_KEY
  process.env.CWA_API_KEY = 'test-placeholder'
  t.after(() => {
    if (previousKey === undefined) delete process.env.CWA_API_KEY
    else process.env.CWA_API_KEY = previousKey
  })
  await assert.rejects(forecast('臺北市'), { name: 'ValiError' })
})

void test('辨識拒絕未完成或含拒答的回應，即使其中有可解析的 JSON', async () => {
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

void test('串流資料依實讀位元組判定容量，恰好上限保留全部內容', async () => {
  const { readBoundedBody } =
    await import('../../src/infrastructure/http/request/bounded-body.server.ts')
  const make = () => new Request('https://example.test', { method: 'POST', body: '一二' })
  assert.deepEqual(await readBoundedBody(make(), 6), Buffer.from('一二'))
  assert.equal(await readBoundedBody(make(), 5), null)
})

void test('upstream keeps native status, cancels discarded bodies and never retries a write', async (t) => {
  const { upstream, upstreamResponse } =
    await import('../../src/infrastructure/http/request/upstream.server.ts')
  let calls = 0,
    cancelled = 0
  t.mock.method(globalThis, 'fetch', (_url: unknown, init: RequestInit) =>
    Promise.try(() => {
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
    }),
  )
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
    upstream('https://example.test', {}, (r) =>
      Promise.try(() => new Error('provider-' + r.status)),
    ),
    /provider-503/,
  )
  assert.equal(cancelled, 3)
  assert.equal(calls, 3)
})

void test('native upstream forbids redirected credential-bearing calls and aborts stalled response bodies', async (t) => {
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

void test('測距拒絕模糊地址、部分相符與越界座標，預報不可冒用其他縣市', async (t) => {
  const { geocodeSite, reverseSite } =
    await import('../../src/infrastructure/integrations/google-maps/geocoding.server.ts')
  for (const key of ['CWA_API_KEY', 'GOOGLE_MAPS_API_KEY']) {
    const before = process.env[key]
    process.env[key] = 'test-placeholder'
    t.after(() => {
      if (before === undefined) delete process.env[key]
      else process.env[key] = before
    })
  }
  const match = {
    geometry: { location: { lat: 25, lng: 121 } },
    address_components: [
      { long_name: 'Other', short_name: 'XX', types: ['country'] },
      { long_name: '臺北市', short_name: '臺北市', types: ['locality'] },
    ],
  }
  const replies: Array<unknown> = [
    { status: 'OK', results: [match, match] },
    { status: 'OK', results: [{ ...match, partial_match: true }] },
    { status: 'OK', results: [{ ...match, geometry: { location: { lat: 91, lng: 121 } } }] },
    { status: 'OK', results: [match] },
    {
      records: {
        location: [
          {
            locationName: '新北市',
            weatherElement: [
              {
                elementName: 'Wx',
                time: [{ startTime: '06', endTime: '18', parameter: { parameterName: '晴' } }],
              },
            ],
          },
        ],
      },
    },
  ]
  t.mock.method(globalThis, 'fetch', () => Promise.try(() => Response.json(replies.shift())))
  assert.equal(await geocodeSite('A'), undefined)
  assert.equal(await geocodeSite('B'), undefined)
  await assert.rejects(geocodeSite('C'))
  assert.deepEqual(await reverseSite([25, 121]), [])
  await assert.rejects(forecast('臺北市'), /找不到預報/)
})

void test('地圖拒絕警告或不符的媒體時釋放串流，不重送請求', async (t) => {
  const key = process.env.GOOGLE_MAPS_API_KEY
  process.env.GOOGLE_MAPS_API_KEY = 'test-placeholder'
  t.after(() => {
    if (key === undefined) delete process.env.GOOGLE_MAPS_API_KEY
    else process.env.GOOGLE_MAPS_API_KEY = key
  })
  const discarded: Array<number> = []
  const responses = [
    new Headers({ 'content-type': 'image/png', 'x-staticmap-api-warning': 'warning' }),
    new Headers({ 'content-type': 'application/json' }),
    new Headers({ 'content-type': 'image/jpeg' }),
  ]
  let calls = 0
  t.mock.method(globalThis, 'fetch', () =>
    Promise.try(() => {
      const n = calls++
      return new Response(
        new ReadableStream({
          cancel() {
            discarded.push(n)
          },
        }),
        { headers: responses[n] },
      )
    }),
  )
  for (const message of [/地圖不可用/, /地圖不可用/, /Invalid map/])
    await assert.rejects(repositoryMap([25, 121], [26, 121]), message)
  assert.equal(calls, 3)
  assert.deepEqual(discarded, [0, 1, 2])
})

void test('地圖 RPC 只編碼符合 PNG 簽章且未超量的位元組', async (t) => {
  const key = process.env.GOOGLE_MAPS_API_KEY
  process.env.GOOGLE_MAPS_API_KEY = 'test-placeholder'
  t.after(() => {
    if (key === undefined) delete process.env.GOOGLE_MAPS_API_KEY
    else process.env.GOOGLE_MAPS_API_KEY = key
  })
  const png = Buffer.from('89504e470d0a1a0a', 'hex')
  const data = [
    Buffer.from('not a PNG'),
    Buffer.concat([png, Buffer.alloc(4.5 * 1024 * 1024)]),
    png,
  ]
  t.mock.method(globalThis, 'fetch', () =>
    Promise.resolve(new Response(data.shift(), { headers: { 'content-type': 'image/png' } })),
  )
  const map = () => repositoryMap([25, 121], [26, 121])
  await assert.rejects(map(), /Invalid map/)
  await assert.rejects(map(), /Invalid map/)
  assert.equal(await map(), 'data:image/png;base64,' + png.toString('base64'))
})
