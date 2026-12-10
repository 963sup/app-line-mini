import assert from 'node:assert/strict'
import test from 'node:test'
import {
  coordinates,
  distanceInKm,
} from '../../src/infrastructure/integrations/google-maps/coordinates.ts'
import { distanceMap } from '../../src/infrastructure/integrations/google-maps/distance-map.server.ts'
import { forecast } from '../../src/infrastructure/integrations/cwa/forecast.server.ts'
import { recognize } from '../../src/infrastructure/integrations/openai/contract/recognition.server.ts'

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
