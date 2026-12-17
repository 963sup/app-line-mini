import assert from 'node:assert/strict'
import test from 'node:test'
import { listInformation } from '../../../application/queries/information/list-information.ts'
import { resolveReference } from '../../../application/queries/information/resolve-reference.ts'

const scope = { kind: 'Repository', id: 'repo' } as const
void test('清冊只投影授權摘要，同名按識別排序，區分空庫與無權', async () => {
  const row = {
    id: 'rev',
    fileId: 'z',
    title: 'B',
    version: 2,
    content: 'private',
    file: { path: 'private' },
  }
  const rows = Object.freeze([
    row,
    { ...row, fileId: 'a', id: 'rev2' },
    { ...row, title: 'A', fileId: 'x', id: 'rev3' },
  ])
  const list = await listInformation({ list: () => Promise.resolve(rows) })
  assert.deepEqual(
    list?.map((a) => a.fileId),
    ['x', 'a', 'z'],
  )
  assert.deepEqual(list[2], {
    fileId: 'z',
    id: 'rev',
    title: 'B',
    version: 2,
  })
  assert.equal(await listInformation({ list: () => Promise.resolve(undefined) }), undefined)
  assert.deepEqual(await listInformation({ list: () => Promise.resolve([]) }), [])
})
void test('解析重查指定來源，拒絕新版替代、跨庫與撤權，來源失敗向上傳遞', async () => {
  const ref = {
    scope,
    source: 'Content',
    assetId: 'doc',
    revision: 'old',
    workId: 'issue',
    purpose: 'proof',
  } as const
  const lookup = (file: string, id: string) => {
    assert.deepEqual([file, id], ['doc', 'old'])
    return Promise.resolve({ ...ref, path: 'private' })
  }
  const extra = { ...ref, secret: 'secret' }
  assert.deepEqual(await resolveReference(extra, lookup), ref)
  assert.equal(await resolveReference(ref, () => Promise.resolve(undefined)), undefined)
  assert.equal(
    await resolveReference(ref, () => Promise.resolve({ ...ref, revision: 'new' })),
    undefined,
  )
  assert.equal(
    await resolveReference(ref, () =>
      Promise.resolve({ ...ref, scope: { ...scope, id: 'other' } }),
    ),
    undefined,
  )
  await assert.rejects(
    resolveReference(ref, () => Promise.reject(new Error('source failed'))),
    /source failed/,
  )
})
