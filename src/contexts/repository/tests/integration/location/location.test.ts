import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { firestoreTest } from '../../../../../../tests/support/firestore.ts'
import { firestoreRepositories } from '../../../../../bootstrap/dependencies/repository/firestore/repository.server.ts'
import { readLocation } from '../../../application/queries/location/read-location.ts'
import { forecast } from '../../../../../infrastructure/integrations/cwa/forecast.server.ts'
import {
  geocodeSite,
  reverseSite,
} from '../../../../../infrastructure/integrations/google-maps/geocoding.server.ts'
import { repositoryMap } from '../../../../../infrastructure/integrations/google-maps/distance-map.server.ts'

void test('跨庫位置依實際 Owner 與讀權查詢，撤權或移轉後不再呼叫外部服務', async (t) => {
  const png =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII='
  const db = firestoreTest(t)
  const store = firestoreRepositories(db)
  const a = db.collection('repositories').doc(randomUUID())
  const b = db.collection('repositories').doc(randomUUID())
  const subject = 'reader'
  const input = { subject, ownerId: 'owner-a', repositoryId: a.id }
  const destination = { ownerId: 'owner-b', repositoryId: b.id }
  const access = { directRoles: [{ uid: subject, role: 'read' }] }
  await a.set({ name: 'A', ownerId: input.ownerId, ...access, address: '25,121' })
  await b.set({
    name: 'B',
    ownerId: destination.ownerId,
    ...access,
    address: '宜蘭縣',
    archived: true,
  })
  for (const key of ['CWA_API_KEY', 'GOOGLE_MAPS_API_KEY']) {
    const previous = process.env[key]
    process.env[key] = 'test-placeholder'
    t.after(() => {
      if (previous === undefined) delete process.env[key]
      else process.env[key] = previous
    })
  }
  let calls = 0
  t.mock.method(globalThis, 'fetch', (inputInput: URL | string) =>
    Promise.try(() => {
      calls++
      const url = new URL(inputInput)
      if (url.hostname === 'opendata.cwa.gov.tw') {
        assert.equal(url.searchParams.get('locationName'), '臺北市')
        return Response.json({
          records: {
            location: [
              {
                locationName: '臺北市',
                weatherElement: [
                  {
                    elementName: 'Wx',
                    time: [{ startTime: '06', endTime: '18', parameter: { parameterName: '晴' } }],
                  },
                ],
              },
            ],
          },
        })
      }
      if (url.pathname.endsWith('staticmap')) {
        assert.deepEqual(url.searchParams.getAll('markers'), ['label:A|25,121', 'label:B|26,121'])
        return new Response(Buffer.from(png, 'base64'), {
          headers: { 'content-type': 'image/png' },
        })
      }
      assert.equal(url.searchParams.get('language'), 'zh-TW')
      if (url.searchParams.has('latlng')) assert.equal(url.searchParams.get('latlng'), '25,121')
      else assert.equal(url.searchParams.get('address'), '宜蘭縣')
      return Response.json({
        status: 'OK',
        results: [
          {
            geometry: { location: { lat: 26, lng: 121 } },
            address_components: [
              { types: ['country'], short_name: 'TW', long_name: '台灣' },
              { types: ['administrative_area_level_1'], short_name: '台北市', long_name: '台北市' },
            ],
          },
        ],
      })
    }),
  )
  const ports = {
    sites: store.readSites.bind(store),
    forecast,
    geocode: geocodeSite,
    reverse: reverseSite,
    map: repositoryMap,
  }
  const weather = await readLocation(subject, input, ports)
  assert.ok(
    weather.status === 'forecast' &&
      weather.county === '臺北市' &&
      weather.periods[0].weather === '晴',
  )
  const distance = () => readLocation(subject, { ...input, destination }, ports)
  const result = await distance()
  assert.ok(
    result.status === 'distance' &&
      result.map === 'data:image/png;base64,' + png &&
      Math.abs(result.km - 111.195) < 0.001,
  )
  assert.equal(calls, 4)
  await b.update({ directRoles: [] })
  assert.equal((await distance()).status, 'not-found')
  await b.update({ ...access, ownerId: 'new-owner' })
  assert.equal((await distance()).status, 'not-found')
  await b.update({ ownerId: destination.ownerId })
  await a.update({ directRoles: [] })
  assert.equal((await distance()).status, 'not-found')
  assert.equal((await readLocation(subject, input, ports)).status, 'not-found')
  assert.equal(calls, 4)
})
