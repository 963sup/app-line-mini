import { transactionScopeBrand } from '../../../../../core/transaction/scope.ts'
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

void test('發布前拒絕越權，封存保留相符重送，失敗依提交結果決定是否清除暫存', async () => {
  const { publishRepositoryFile } =
    await import('../../../application/commands/information/write-file.ts')
  const { filePublication } = await import('../../../domain/information/file.ts')
  const intent = { action: 'create', requestId: 'request', title: 'title' } as const
  const file = { path: 'fresh', name: 'document', size: 1, sha256: 'hash' }
  const command = { ...intent, file }
  const previous = { title: 'title', version: 1, file: { ...file, path: 'prior' } }
  assert.deepEqual(filePublication(previous, command, 1, true), { action: 'replay', path: 'prior' })
  assert.deepEqual(filePublication(undefined, command, 1, true), { action: 'conflict' })
  assert.deepEqual(filePublication({ ...previous, title: 'wrong' }, command, 1, false), {
    action: 'conflict',
  })
  const target = { ownerId: 'owner', ownerVersion: 1, ownerGeneration: 3, canManage: true }
  const trace: Array<string> = []
  const ports: Parameters<typeof publishRepositoryFile>[1] = {
    access: () => Promise.resolve(target),
    stage: () => {
      trace.push('stage')
      return Promise.resolve(file)
    },
    writer: (access) => () => {
      assert.equal(access, target)
      return Promise.resolve(undefined)
    },
    discard: (path) => {
      trace.push(path)
      return Promise.resolve()
    },
  }
  assert.deepEqual(
    await publishRepositoryFile(intent, {
      ...ports,
      access: () => Promise.resolve({ ...target, canManage: false }),
    }),
    { status: 'forbidden' },
  )
  assert.equal(trace.length, 0)
  assert.deepEqual(await publishRepositoryFile(intent, ports), { status: 'conflict' })
  assert.deepEqual(trace, ['stage', 'fresh'])
  await assert.rejects(
    publishRepositoryFile(intent, {
      ...ports,
      writer: () => () => Promise.reject(new Error('unknown')),
    }),
    /unknown/,
  )
  assert.deepEqual(trace, ['stage', 'fresh', 'stage'])
})

void test('下載只使用授權的固定版次，無權時不可存取物件，保留舊版識別且不輸出路徑', async () => {
  const { downloadRevision, resolveFileRevision } =
    await import('../../../application/queries/information/read-files.ts')
  const file = { path: 'internal', name: 'name', size: 1, sha256: 'hash' }
  assert.equal(
    resolveFileRevision('../bad', () => assert.fail()),
    undefined,
  )
  assert.equal(
    await downloadRevision(
      () => Promise.resolve(undefined),
      () => assert.fail(),
    ),
    undefined,
  )
  const result = await downloadRevision(
    () => resolveFileRevision('legacy', () => Promise.resolve(file)),
    (path) => {
      assert.equal(path, file.path)
      return Promise.resolve({ body: 'data' })
    },
  )
  assert.deepEqual(result, { name: file.name, body: 'data' })
})

void test('知識揭露先核對狀態與管理資格，符合時才在同一交易驗證固定證據', async () => {
  const { operateKnowledgeEntry } =
    await import('../../../application/commands/information/manage-knowledge-entry.ts')
  const attempt = { [transactionScopeBrand]: true } as const
  const read = { action: 'read', id: 'entry', ownerId: 'owner', repositoryId: 'repo' } as const
  const evidence = { fileId: 'file', revisionId: 'fixed' }
  for (const state of ['draft', 'verified', 'published', 'withdrawn'] as const) {
    for (const canManage of [true, false]) {
      for (const exists of [true, false]) {
        const entry = { id: read.id, state, title: 'title', claim: 'claim', evidence, version: 1 }
        let checked = 0
        const outcome = await operateKnowledgeEntry('reader', read, {
          unitOfWork: { run: (work) => work(attempt) },
          repository: () =>
            Promise.resolve({
              ownerId: read.ownerId,
              ownerGeneration: 3,
              archived: false,
              ownerAccess: { canManage },
            }),
          store: (tx, _, generation) => {
            assert.equal(tx, attempt)
            assert.equal(generation, 3)
            return { read: () => Promise.resolve(entry), save: () => assert.fail() }
          },
          evidenceExists: (tx, id, ref) => {
            assert.equal(tx, attempt)
            assert.equal(id, read.repositoryId)
            assert.deepEqual(ref, evidence)
            checked++
            return Promise.resolve(exists)
          },
        })
        const permitted = canManage ? state !== 'withdrawn' : state === 'published'
        assert.equal(checked, Number(permitted))
        assert.deepEqual(
          outcome,
          permitted && exists ? { status: 'ok', record: entry } : { status: 'not-found' },
        )
      }
    }
  }
})
