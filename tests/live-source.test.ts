import { QueryClient, QueryObserver, hashKey } from '@tanstack/react-query'
import { retryDeniedSources, subscribe } from '../src/app/features/repository/live/registry.ts'
import type { Listen } from '../src/app/features/repository/live/registry.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

void test('one subscription per actor and source, one refresh per active query, no late reads', async (t) => {
  const client = new QueryClient()
  const key = ['repo', 'me']
  let reads = 0,
    stops = 0
  const observer = new QueryObserver(client, {
    queryKey: key,
    queryFn: () => Promise.resolve(++reads),
    staleTime: Infinity,
  })
  const release = observer.subscribe(() => {})
  await observer.refetch()
  t.after(() => {
    release()
    client.clear()
  })
  const events: Array<Parameters<Listen>[1]> = []
  const listen: Listen = (_, emit) => {
    events.push(emit)
    return () => {
      stops++
    }
  }
  const attach = (id: string, subject = 'me') =>
    subscribe(client, { channel: 'versions', subject, id }, key, hashKey(key), listen, 5000)
  const a = attach('one'),
    b = attach('one'),
    other = attach('two'),
    actor = attach('one', 'other')
  assert.equal(events.length, 3)
  actor()
  a()
  a()
  assert.equal(stops, 1)
  const flush = () => new Promise((resolve) => setTimeout(resolve, 120))
  events[0]('1.1')
  events[1]('')
  await flush()
  assert.equal(reads, 1)
  events[0]('6.1')
  events[0]('6.1')
  events[1]('6.2')
  await flush()
  assert.equal(reads, 2)
  events[0]('6.1')
  events[1]('6.3')
  await observer.refetch()
  await flush()
  assert.equal(reads, 3)
  events[0]('6.4')
  b()
  other()
  events[0]('6.5')
  await flush()
  assert.equal(reads, 3)
  assert.equal(stops, 3)
})

void test('only a current access change restarts a denied shared subscription', () => {
  const client = new QueryClient()
  const events: Array<Parameters<Listen>[1]> = []
  const listen: Listen = (_, emit) => {
    events.push(emit)
    return () => {}
  }
  const release = subscribe(
    client,
    { subject: 'viewer', id: 'repo', channel: 'collaboration' },
    ['issues'],
    'issues',
    listen,
  )
  events[0](null)
  retryDeniedSources(client, 'other')
  assert.equal(events.length, 1)
  retryDeniedSources(client, 'viewer')
  retryDeniedSources(client, 'viewer')
  assert.equal(events.length, 2)
  events[1](null)
  release()
  retryDeniedSources(client, 'viewer')
  assert.equal(events.length, 2)
})
