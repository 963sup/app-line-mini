import { loginWithLine, scopedTest as test } from '../support/browser-firebase.ts'
import { expect } from '@playwright/test'

test(
  '工作區資源經平台 Session 新增、更名與刪除',
  { tag: '@isolated' },
  async ({ baseURL, request, actorScope }) => {
    const headers = { origin: new URL(baseURL!).origin }
    const post = (path: string, data: object) => request.post('/api/' + path, { headers, data })
    expect((await post('project/manage', { action: 'delete', id: 'unknown' })).status()).toBe(401)
    await loginWithLine(request, headers.origin, actorScope[0]!.token)

    const organizationId = 'organization:' + crypto.randomUUID()
    const account = { accountId: organizationId }
    expect(
      (
        await post('account/manage-owners', { ...account, action: 'create', name: '原始組織' })
      ).ok(),
    ).toBe(true)
    expect(
      (
        await post('account/manage-owners', {
          ...account,
          action: 'rename',
          expectedVersion: 1,
          name: '新組織',
        })
      ).ok(),
    ).toBe(true)
    const inspect = await post('account/manage-owners', { ...account, action: 'inspect' })
    expect(await inspect.json()).toMatchObject({ ownership: { name: '新組織', version: 2 } })

    const project = { organizationId, title: '原始專案', requestId: crypto.randomUUID() }
    const created = await post('project/create-project', project)
    expect(created.ok()).toBe(true)
    const original = await created.json()
    const { id } = original.project
    expect(
      (
        await post('project/manage', { organizationId, id, action: 'rename', title: '新專案' })
      ).ok(),
    ).toBe(true)
    const listing = await post('project/list-my-projects', { organizationId })
    expect(await listing.json()).toMatchObject({ projects: [{ id, title: '新專案' }] })
    expect(
      (
        await post('account/manage-owners', { ...account, action: 'delete', expectedVersion: 2 })
      ).status(),
    ).toBe(409)
    expect((await post('project/manage', { organizationId, id, action: 'delete' })).ok()).toBe(true)
    const replay = await post('project/create-project', project)
    expect(replay.status()).toBe(200)
    expect(await replay.json()).toEqual(original)
    const afterDelete = await post('project/list-my-projects', { organizationId })
    expect(await afterDelete.json()).toMatchObject({ projects: [] })
    expect(
      (
        await post('account/manage-owners', { ...account, action: 'delete', expectedVersion: 2 })
      ).ok(),
    ).toBe(true)
  },
)
