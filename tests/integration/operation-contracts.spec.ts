import { expect } from '@playwright/test'
import { appOrigin } from '../../mocks/line/simulator/ports.ts'
import { openScopedPage, readAccountId, scopedTest as test } from '../support/browser-firebase.ts'

test(
  '受限 Operation 從原生 Server Function 驗證工作階段與操作者',
  { tag: '@isolated' },
  async ({ page, actorScope }) => {
    test.slow()
    await page.goto('/')
    const invoke = () =>
      page.evaluate(async () => {
        const root = '/src/routes/functions/'
        const { readActionsUsage } = await import(
          root + 'repository/actions/read-actions-usage.functions.ts'
        )
        const { run } = await import(root + 'notification/inbox/set-notice-state.functions.ts')
        const subject = 'another-account'
        const usage = await readActionsUsage({ data: { subject, repositoryId: 'sample' } })
        const notice = await run({
          data: { subject, threadIds: ['a'.repeat(64)], field: 'read', value: true },
        })
        return [usage, notice]
      })
    expect(await invoke()).toEqual([{ status: 'unauthenticated' }, { status: 'unauthenticated' }])
    await openScopedPage(page, appOrigin, actorScope[0]!)
    expect(await invoke()).toEqual([{ status: 'forbidden' }, { status: 'forbidden' }])
  },
)

test(
  'Project 建立以同一 requestId 從 HTTP 與 RPC 重送，舊 Session 拒絕後不保留收據',
  { tag: '@isolated' },
  async ({ page, actorScope }) => {
    await openScopedPage(page, appOrigin, actorScope[0]!)
    const headers = { origin: appOrigin }
    const subject = await readAccountId(page.request, headers.origin)
    const organizationId = 'organization:' + crypto.randomUUID()
    const organization = await page.request.post('/api/account/manage-owners', {
      headers,
      data: { action: 'create', accountId: organizationId, name: organizationId },
    })
    expect(organization.status()).toBe(200)
    const requestId = crypto.randomUUID()
    const rpc = (data: {
      subject: string
      organizationId: string
      title: string
      requestId: string
    }) =>
      page.evaluate(async (data) => {
        const root = '/src/routes/functions/project/project/'
        const { submitCreateProject } = await import(root + 'create-project.functions.ts')
        return submitCreateProject({ data })
      }, data)
    expect(
      await rpc({ subject: 'previous-session', organizationId, requestId, title: 'Denied' }),
    ).toEqual({
      status: 'forbidden',
    })
    const fields = { title: 'Project ' + requestId, requestId, organizationId }
    const post = (data: object) =>
      page.request.post('/api/project/create-project', { headers, data })
    const http = await post({ ...fields, subject: 'ignored legacy field' })
    expect(http.status()).toBe(200)
    const expected = await http.json()
    expect(expected).toEqual({
      status: 'ok',
      project: { id: expect.any(String), number: expect.any(Number), title: fields.title },
    })
    expect(await rpc({ ...fields, subject })).toEqual(expected)
    expect((await post({ ...fields, title: 'Changed' })).status()).toBe(409)
    expect(await rpc({ ...fields, title: 'Changed', subject })).toEqual({ status: 'conflict' })
    const change = (data: object) =>
      page.evaluate(async (data) => {
        const root = '/src/routes/functions/project/project/'
        const { submitProjectChange } = await import(root + 'manage-project.functions.ts')
        return submitProjectChange({ data })
      }, data)
    const target = { id: expected.project.id, organizationId }
    const close = { ...target, action: 'close', expectedVersion: 0 }
    expect(await change({ ...close, subject: 'previous-session' })).toEqual({ status: 'forbidden' })
    const legacy = await page.request.post('/api/project/manage', {
      headers,
      data: { ...close, subject: 'ignored legacy field' },
    })
    expect(legacy.status()).toBe(200)
    expect(await legacy.json()).toEqual({ status: 'ok' })
    expect(await change({ ...close, subject })).toEqual({ status: 'conflict' })
    expect(await change({ ...target, action: 'reopen', expectedVersion: 1, subject })).toEqual({
      status: 'ok',
    })
  },
)
