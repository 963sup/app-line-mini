import assert from 'node:assert/strict'
import test from 'node:test'
import { QueryClient } from '@tanstack/react-query'
import { projectKeys } from '../src/app/features/project/query-keys.ts'
import { repositoryKeys } from '../src/app/features/repository/query-keys.ts'
import { contractKeys } from '../src/app/features/contract/query-keys.ts'
import { inboxKey } from '../src/app/features/notification/query-keys.ts'
import { updateAccountResourceQueries } from '../src/app/workflows/account-selection/update-account-resource-queries.ts'

test('Dashboard 與未讀收件匣合併同一請求，撤權清除該身分的結果', async () => {
  const client = new QueryClient()
  const dashboard = inboxKey('member', { view: 'inbox', unread: true })
  const inbox = inboxKey('member', { view: 'inbox', unread: true, sort: 'newest' })
  const otherActor = inboxKey('other-member', { unread: true })
  let requests = 0
  const read = async () => ++requests
  try {
    assert.deepEqual(
      await Promise.all([
        client.fetchQuery({ queryKey: dashboard, queryFn: read }),
        client.fetchQuery({ queryKey: inbox, queryFn: read }),
      ]),
      [1, 1],
    )
    assert.equal(requests, 1)
    assert.equal(client.getQueryData(otherActor), undefined)
    client.setQueryData(otherActor, 0)
    updateAccountResourceQueries(client, 'member', 'org-a', 'revoked')
    assert.equal(client.getQueryData(dashboard), undefined)
    assert.equal(client.getQueryData(inbox), undefined)
    assert.equal(client.getQueryData(otherActor), 0)
  } finally {
    client.clear()
  }
})

test('重設撤權的帳戶查詢，丟棄舊回應並保留其他帳戶與身分的快取', async () => {
  const client = new QueryClient()
  const issues = repositoryKeys.issues('member', 'org-a', 'repository')
  const project = projectKeys.list('member', 'org-a')
  const otherWorkspace = repositoryKeys.issues('member', 'org-b', 'org-a')
  const otherActor = projectKeys.list('other-member', 'org-a')
  try {
    client.setQueryData(issues, '舊 Issue')
    client.setQueryData(project, '舊 Project')
    client.setQueryData(otherWorkspace, '其他工作區的 Issue')
    client.setQueryData(otherActor, '其他身分的 Project')

    let resolveLate!: (data: string) => void
    const lateResponse = new Promise<string>((resolve) => {
      resolveLate = resolve
    })
    const fetching = client.fetchQuery({ queryKey: issues, queryFn: () => lateResponse })
    const cancelled = assert.rejects(fetching, { name: 'Error', message: 'CancelledError' })
    await client.resetQueries({ queryKey: repositoryKeys.issueScope('member', 'org-a') })
    await client.resetQueries({ queryKey: projectKeys.list('member', 'org-a') })
    resolveLate('撤權前發出的回應')
    await cancelled

    assert.equal(client.getQueryData(issues), undefined)
    assert.equal(client.getQueryData(project), undefined)
    assert.equal(client.getQueryData(otherWorkspace), '其他工作區的 Issue')
    assert.equal(client.getQueryData(otherActor), '其他身分的 Project')
  } finally {
    client.clear()
  }
})

test('帳戶撤權清除操作者的合約快取並隔離其他操作者', () => {
  const client = new QueryClient()
  const contract = contractKeys.detail('member', 'repository', 'contract')
  const otherActor = contractKeys.detail('other-member', 'repository', 'contract')
  try {
    client.setQueryData(contract, '撤權前的合約')
    client.setQueryData(otherActor, '另一身分的合約')

    updateAccountResourceQueries(client, 'member', 'org-a', 'revoked')

    assert.equal(client.getQueryData(contract), undefined)
    assert.equal(client.getQueryData(otherActor), '另一身分的合約')
  } finally {
    client.clear()
  }
})
