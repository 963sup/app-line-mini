import { searchResourceDirectory } from '../../../application/queries/directory/search-directory.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { listGlobalResources } from '../../../../../bootstrap/operations/account/all/directory-page.server.ts'

function sources() {
  const repositories = Array.from({ length: 24 }, (_, n) => ({
    id: 'r' + String(n).padStart(2, '0'),
    name: 'Same title',
  }))
  return {
    memberships: () => Promise.resolve([{ id: 'organization:b', name: 'B' }]),
    directlyGrantedRepositories: () => Promise.resolve([{ ...repositories[0], ownerId: 'z' }]),
    repositories: (
      owner: string,
      _subject: string,
      { after, inclusive, limit }: { after?: string; inclusive?: boolean; limit: number },
    ) =>
      Promise.try(() =>
        (owner === 'a' ? repositories : repositories.slice(0, 1))
          .filter(({ id }) => after === undefined || id > after || (inclusive && id === after))
          .slice(0, limit),
      ),
    projects: () => Promise.resolve([]),
    content: () => Promise.resolve([]),
    onUnavailable: () => {},
  }
}

void test('全域清單游標綁定觀看者和條件，穩定翻頁並保留其他 Owner 結果', async () => {
  const source = sources()
  const input = { subject: 'a', kind: 'repository' } as const
  const first = await listGlobalResources(input, source)
  assert.equal(first.status, 'ok')
  assert.equal(first.items.length, 20)
  assert.equal(first.coverage, 'continuing')
  const cursor = first.nextCursor!
  assert.deepEqual(await listGlobalResources({ ...input, subject: 'b', cursor }, source), {
    status: 'invalid',
  })
  assert.deepEqual(await listGlobalResources({ ...input, ownerId: 'z', cursor }, source), {
    status: 'invalid',
  })
  const [binding] = JSON.parse(cursor) as [string, unknown]
  assert.deepEqual(
    await listGlobalResources(
      { ...input, cursor: JSON.stringify([binding, { owner: 'a', after: 'repositories/r19' }]) },
      source,
    ),
    { status: 'invalid' },
  )
  const next = await listGlobalResources({ ...input, cursor }, source)
  assert.equal(next.status, 'ok')
  assert.deepEqual(
    next.items.map(({ ownerId, id }) => [ownerId, id]),
    [
      ['a', 'r20'],
      ['a', 'r21'],
      ['a', 'r22'],
      ['a', 'r23'],
      ['organization:b', 'r00'],
      ['z', 'r00'],
    ],
  )
  assert.equal(next.nextCursor, null)
})

void test('跨庫讀取預算與部分失敗提供續讀位置', async () => {
  const source = {
    ...sources(),
    memberships: () =>
      Promise.try(() => assert.fail('An explicit owner needs no membership discovery')),
    directlyGrantedRepositories: () =>
      Promise.try(() => assert.fail('An explicit owner needs no cross-owner grant discovery')),
  }
  const input = { subject: 'a', ownerId: 'a', kind: 'discussion' } as const
  const first = await listGlobalResources(input, source)
  assert.equal(first.status, 'ok')
  assert.equal(first.items.length, 0)
  assert.equal(first.coverage, 'continuing')
  const seen: Array<string> = []
  const next = await listGlobalResources(
    { ...input, cursor: first.nextCursor! },
    {
      ...source,
      content: ({ repositoryId }: { repositoryId: string }) =>
        Promise.try(() => {
          seen.push(repositoryId)
          if (repositoryId === 'r08') throw new Error('source down')
          return []
        }),
    },
  )
  assert.equal(next.status, 'ok')
  assert.equal(next.coverage, 'unavailable')
  assert.deepEqual(seen, ['r07', 'r08'])
  assert.ok(next.nextCursor)
  const resumed: Array<string> = []
  await listGlobalResources(
    { ...input, cursor: next.nextCursor },
    {
      ...source,
      content: ({ repositoryId }) => {
        resumed.push(repositoryId)
        return Promise.resolve([])
      },
    },
  )
  assert.equal(resumed[0], 'r08')
})

void test('狀態篩選跨過未命中頁面，並與游標綁定', async () => {
  const rows = Array.from({ length: 22 }, (_, index) => ({
    id: String(index).padStart(2, '0'),
    number: index + 1,
    title: 'Issue ' + index,
    closed: index < 21,
  }))
  const source = {
    ...sources(),
    repositories: () => Promise.resolve([{ id: 'repo', name: 'Repository' }]),
    content: ({ after, limit }: { after?: string; limit: number }) =>
      Promise.try(() => rows.filter(({ id }) => after === undefined || id > after).slice(0, limit)),
  }
  const input = { subject: 'a', ownerId: 'a', kind: 'issue', state: 'open' } as const
  const first = await listGlobalResources(input, source)
  assert.equal(first.status, 'ok')
  assert.deepEqual(first.items, [])
  assert.equal(first.coverage, 'continuing')
  const cursor = first.nextCursor!
  const second = await listGlobalResources({ ...input, cursor }, source)
  assert.equal(second.status, 'ok')
  assert.deepEqual(
    second.items.map(({ id }) => id),
    ['21'],
  )
  assert.equal(second.nextCursor, null)
  assert.deepEqual(await listGlobalResources({ ...input, cursor, state: 'closed' }, source), {
    status: 'invalid',
  })
})

void test('專案續頁只遍歷本人及成員組織，略過儲存庫直接授權', async () => {
  const source = {
    ...sources(),
    directlyGrantedRepositories: () => Promise.try(() => assert.fail('repository grants')),
    repositories: () => Promise.try(() => assert.fail('repositories')),
    projects: (
      owner: string,
      _subject: string,
      { after, limit }: { after?: string; limit: number },
    ) =>
      Promise.try(() =>
        Array.from({ length: owner === 'a' ? 21 : 1 }, (_, n) => ({
          id: owner + String(n).padStart(2, '0'),
          title: 'Project',
          number: n + 1,
        }))
          .filter(({ id }) => after === undefined || id > after)
          .slice(0, limit),
      ),
  }
  const input = { subject: 'a', kind: 'project' } as const
  const first = await listGlobalResources(input, source)
  assert.equal(first.status, 'ok')
  assert.equal(first.items.length, 20)
  assert.equal(first.coverage, 'continuing')
  const last = await listGlobalResources({ ...input, cursor: first.nextCursor! }, source)
  assert.equal(last.status, 'ok')
  assert.deepEqual(
    last.items.map(({ id }) => id),
    ['a20', 'organization:b00'],
  )
  assert.equal(last.coverage, 'complete')
  assert.equal(last.nextCursor, null)
})

void test('個人選擇器不讀取名冊、直接授權或任何資源', async () => {
  const unexpected = () => Promise.reject(new Error('unexpected read'))
  const result = await searchResourceDirectory(
    { subject: 's', term: 'query', profilesOnly: true },
    {
      memberships: unexpected,
      directlyGrantedRepositories: unexpected,
      repositories: unexpected,
      projects: unexpected,
      profiles: (subject, term, picker) => {
        assert.deepEqual([subject, term, picker], ['s', 'query', true])
        return Promise.resolve([{ id: 'id', displayName: 'A' }])
      },
    },
  )
  assert.deepEqual(result, { status: 'ok', hits: [{ id: 'id', kind: 'account', title: 'A' }] })
})

void test('專案目錄不查詢 Repository 直接授權或內容', async () => {
  const unexpected = () => Promise.reject(new Error('unexpected repository access'))
  const page = await listGlobalResources(
    { subject: 'a', kind: 'project' },
    {
      ...sources(),
      directlyGrantedRepositories: unexpected,
      repositories: unexpected,
      content: unexpected,
      projects: (owner) => Promise.resolve([{ id: owner, title: owner, number: 1 }]),
    },
  )
  assert.equal(page.status, 'ok')
  assert.deepEqual(
    page.items.map((entry) => entry.kind),
    ['project', 'project'],
  )
})
