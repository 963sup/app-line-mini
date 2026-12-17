import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { randomUUID } from 'node:crypto'
import { contract } from '../../../contracts/operations/location/read-location.contract.ts'
import { contract as manage } from '../../../contracts/operations/repository/manage-repository.contract.ts'
import { readLocation } from '../../../application/queries/location/read-location.ts'
import { distanceInKm, forecastCounty, sitePoint } from '../../../domain/location/location.ts'
import { readLocationForActor } from '../../../../../bootstrap/operations/repository/location/read-location.server.ts'

const input = { subject: 'actor', ownerId: 'owner', repositoryId: randomUUID() }
const destination = { ownerId: 'other', repositoryId: randomUUID() }
const sites = new Map([
  [input.repositoryId, { ownerId: 'owner', address: '台北市中山區', addressCenter: '25,121' }],
  [destination.repositoryId, { ownerId: 'other', address: '宜蘭縣', addressCenter: '26,121' }],
])
const ports = {
  sites: () => Promise.resolve(sites),
  geocode: () => {
    return Promise.reject(Error('Unexpected lookup'))
  },
  reverse: () => Promise.resolve(['臺北市']),
  forecast: (county: string) =>
    Promise.resolve([{ start: '6', end: '12', weather: county, rain: '10', min: '20', max: '25' }]),
  map: () => {
    return Promise.reject(Error('map offline'))
  },
}

void test('確認座標獨立於半徑，舊座標地址可沿用，無效中心不得繞過圍籬', () => {
  const command = {
    action: 'set-address',
    id: input.repositoryId,
    address: '臺北市',
    addressCenter: '25,121',
    addressRadiusMeters: null,
  }
  const schema = manage.actions['set-address'].input
  const parsed = v.parse(schema, command)
  assert.equal(parsed.action, 'set-address')
  assert.equal(parsed.addressCenter, '25,121')
  for (const change of [
    { addressCenter: '91,121' },
    { address: null },
    { addressRadiusMeters: 0 },
    { addressRadiusMeters: 5, addressCenter: null },
  ])
    assert.equal(v.safeParse(schema, { ...command, ...change }).success, false)
  assert.deepEqual(sitePoint({ address: '25,121' }), [25, 121])
  assert.equal(sitePoint({ address: '25,121', addressCenter: 'invalid' }), undefined)
  assert.ok(Math.abs(distanceInKm([-15.3848, 0], [15.3848, -180]) - 6371 * Math.PI) < 1e-6)
})

void test('僅接受儲存庫識別，雙端讀權及歸屬重驗，地圖故障仍回傳距離', async () => {
  assert.equal(v.safeParse(contract.input, { ...input, county: '臺北市' }).success, false)
  assert.equal(
    v.safeParse(contract.input, { ...input, destination: { ...destination, lat: 25 } }).success,
    false,
  )
  assert.deepEqual(await readLocationForActor({ subject: 'wrong' }, input), { status: 'forbidden' })
  const read = (target: typeof destination) =>
    readLocation('actor', { ...input, destination: target }, ports)
  assert.equal((await read(input)).status, 'invalid')
  assert.equal((await read({ ...destination, ownerId: 'wrong' })).status, 'not-found')
  assert.equal((await read({ ...destination, repositoryId: randomUUID() })).status, 'not-found')
  const result = await read(destination)
  assert.ok(result.status === 'distance' && !result.map && Math.abs(result.km - 111.195) < 0.001)
})

void test('縣市依地址、經緯度判斷，無法定位時不套用預設值', async () => {
  assert.equal(forecastCounty(' 100 台灣台北市中正區'), '臺北市')
  assert.equal(forecastCounty('新竹縣竹北市'), '新竹縣')
  assert.equal(forecastCounty('新竹市東區'), '新竹市')
  assert.equal(forecastCounty('未知'), undefined)
  const result = await readLocation('actor', input, ports)
  assert.ok(result.status === 'forecast' && result.county === '臺北市')
  for (const names of [['台中市'], [], ['臺北市', '新北市']]) {
    const value = await readLocation('actor', input, {
      ...ports,
      sites: () =>
        Promise.try(() => new Map([[input.repositoryId, { ownerId: 'owner', address: '24,120' }]])),
      reverse: () => Promise.resolve(names),
    })
    assert.equal(
      value.status === 'forecast' ? value.county : value.status,
      names.length === 1 ? '臺中市' : 'unlocated',
    )
  }
})
