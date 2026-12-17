import { rankPopularRepositories } from '../../../domain/repository/star.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { readStars } from '../../../application/queries/star/read-stars.ts'

void test('不可讀庫隱藏星數，本人清單依目前來源授權回傳', async () => {
  const reader = { list: () => Promise.resolve([]), summary: () => Promise.resolve(undefined) }
  assert.deepEqual(await readStars(undefined, reader), { status: 'ok', repositories: [] })
  assert.deepEqual(await readStars('private', reader), { status: 'not-found' })
})

void test('熱門庫限六筆，同名同數依穩定識別排序，摘要不揭露計數', () => {
  assert.equal(
    rankPopularRepositories([
      { id: 'q', name: 'A', count: 2 },
      { id: 'p', name: 'Z', count: 4 },
    ])[0].id,
    'p',
  )
  assert.equal(
    rankPopularRepositories([
      { id: 'p', name: 'Z', count: 4 },
      { id: 'q', name: 'A', count: 2 },
    ])[0].id,
    'p',
  )
  const rows = ['g', 'b', 'e', 'a', 'd', 'c', 'f'].map((id) => ({
    id,
    name: 'same',
    count: id === 'g' ? null : 0,
  }))
  assert.deepEqual(
    rankPopularRepositories(rows).map((row) => row.id),
    ['a', 'b', 'c', 'd', 'e', 'f'],
  )
  assert.equal(rankPopularRepositories([{ id: 'z', name: 'z', count: null }])[0].count, null)
})
