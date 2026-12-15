import assert from 'node:assert/strict'
import test from 'node:test'
import { readPublicRepositorySummary } from '../../../application/queries/repository/read-public-container.ts'
test('公開投影使用完整的容器定位，私人與不存在共用結果', async () => {
  const location = { ownerId: 'owner', id: 'c' }
  assert.deepEqual(
    await readPublicRepositorySummary(location, async (key) => {
      assert.deepEqual(key, location)
      return { ownerId: location.ownerId, name: 'title', publicSummary: true }
    }),
    { status: 'ok', container: { title: 'title' } },
  )
  assert.deepEqual(
    await readPublicRepositorySummary(location, async () => ({
      ...location,
      name: 'private',
      publicSummary: false,
    })),
    { status: 'not-found' },
  )
  assert.deepEqual(await readPublicRepositorySummary(location, async () => undefined), {
    status: 'not-found',
  })
  assert.deepEqual(
    await readPublicRepositorySummary(location, async () => ({
      ownerId: 'other',
      name: 'title',
      publicSummary: true,
    })),
    { status: 'not-found' },
  )
})
