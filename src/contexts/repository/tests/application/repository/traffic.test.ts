import assert from 'node:assert/strict'
import test from 'node:test'
import { dailyTraffic, summarizeTraffic } from '../../../application/queries/insights/traffic.ts'
import { addVisit, trafficWindow } from '../../../domain/traffic/traffic.ts'

void test('Community and Traffic agree on daily totals and distinguish missing observations', () => {
  const now = Date.UTC(2026, 11, 12, 12)
  const day = '2026-12-12'
  const empty = { day, visits: [], limited: false }
  const visit = { id: 'a', visitor: 'u', section: 'discussions' } as const
  const one = addVisit(empty, visit)
  const two = addVisit(one.day, { ...visit, id: 'b', section: 'content' })
  const daily = dailyTraffic([two.day], trafficWindow(now))
  const stats = summarizeTraffic(daily)
  assert.equal(stats.daily, daily.daily)
  assert.deepEqual(stats.daily.at(-1), { day, views: 2, unique: 1, discussions: 1, limited: false })
  assert.equal(stats.daily[0].views, null)
  assert.deepEqual(stats.breakdown[0].sources, [{ source: 'unknown', count: 2, unique: 1 }])
  assert.equal(stats.breakdown[0].sections[0].unique, 1)
  assert.deepEqual(stats.sources, [{ source: 'unknown', count: 2 }])
  assert.deepEqual(stats.sections, [
    { section: 'content', count: 1 },
    { section: 'discussions', count: 1 },
  ])
})
