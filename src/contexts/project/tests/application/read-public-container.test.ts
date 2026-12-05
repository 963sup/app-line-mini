import assert from 'node:assert/strict'
import test from 'node:test'
import { execute } from '../../application/queries/read-public-container.ts'
test('公開投影使用完整的容器定位，私人與不存在共用結果', async () => {
  const location = { ownerId: 'owner', number: '1' }
  assert.deepEqual(
    await execute(location, async (key) => {
      assert.deepEqual(key, location)
      return { title: 'title' }
    }),
    { status: 'ok', container: { title: 'title' } },
  )
  assert.deepEqual(await execute(location, async () => undefined), { status: 'not-found' })
})
