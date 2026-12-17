import assert from 'node:assert/strict'
import test from 'node:test'
import { readPublicProjectSummary } from '../../../application/queries/project/read-public-container.ts'

void test('公開投影使用完整的容器定位，私人與不存在共用結果', async () => {
  const location = { ownerId: 'owner', number: '1' }
  assert.deepEqual(
    await readPublicProjectSummary(location, (key) =>
      Promise.try(() => {
        assert.deepEqual(key, location)
        return { title: 'title', visibility: { visible: true } }
      }),
    ),
    { status: 'ok', container: { title: 'title' } },
  )
  assert.deepEqual(
    await readPublicProjectSummary(location, () => Promise.resolve({ title: 'title' })),
    {
      status: 'not-found',
    },
  )
  assert.deepEqual(await readPublicProjectSummary(location, () => Promise.resolve(undefined)), {
    status: 'not-found',
  })
})
