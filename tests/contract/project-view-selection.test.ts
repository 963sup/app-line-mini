import assert from 'node:assert/strict'
import test from 'node:test'
import { selectProjectItems } from '../../src/app/features/project/views/select-project-items.ts'
import type { ProjectItem } from '../../src/contexts/project/contracts/client.ts'

void test('Project layouts share title filter, deterministic ordering and original item identity', () => {
  const items: Array<ProjectItem> = [
    { id: 'z', kind: 'draft', title: 'Beta' },
    { id: 'b', kind: 'draft', title: 'Alpha' },
    { id: 'a', kind: 'draft', title: 'Alpha' },
    { id: 'c', kind: 'draft', title: 'Other' },
  ]
  const ids = (filter: string, sort: 'source' | 'asc' | 'desc') =>
    selectProjectItems(items, { filter, sort }).map((item) => item.id)
  assert.deepEqual(ids('', 'source'), ['z', 'b', 'a', 'c'])
  assert.deepEqual(ids('ALPHA', 'source'), ['b', 'a'])
  assert.deepEqual(ids('', 'asc'), ['a', 'b', 'z', 'c'])
  assert.deepEqual(ids('', 'desc'), ['c', 'z', 'a', 'b'])
  assert.deepEqual(ids('missing', 'source'), [])
  assert.deepEqual(
    items.map((item) => item.id),
    ['z', 'b', 'a', 'c'],
  )
  assert.equal(selectProjectItems(items, { filter: 'beta', sort: 'asc' })[0], items[0])
})
