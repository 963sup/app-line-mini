import { EventEmitter, once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  accountMenu,
  api,
  callOperation,
  login,
  repositoryOwnerName,
  sessionUid,
} from './e2e-actors.fixture'
import { register } from './e2e-registration.fixture'

test('private repository access follows the active grant', async ({
  browser,
  page: a,
  request,
}) => {
  test.setTimeout(160000)
  a.setDefaultTimeout(20000)

  const b = await browser.newPage()
  const c = await browser.newPage()
  try {
    const { scope, actor } = await register(request)
    const ownerId = await login(a, 'Local owner')
    await a.goto('about:blank')
    const uid = await login(b, 'Local developer')
    await b.goto('about:blank')
    const outsider = await login(c, actor.name, scope)
    expect(new Set([ownerId, uid, outsider]).size).toBe(3)
    const name = 'private-' + randomUUID().slice(0, 10)
    const create = { name, requestId: randomUUID() }
    const loginName = await repositoryOwnerName(ownerId)
    const created = await api(a, '/api/user/repos', create)
    expect(created).toMatchObject({ code: 201, body: { repository: { name } } })
    const repositoryId = created.body.repository.id
    const target = { ownerId, repositoryId }
    const access = (p: Page, action: string, version?: number) =>
      callOperation(p, 'access', {
        ...target,
        action,
        version,
        ...(action === 'inspect-direct' ? {} : { uid }),
        role: action === 'set-role' ? (version === 0 ? 'write' : null) : undefined,
      })
    const path = '/repositories/' + ownerId + '/' + repositoryId
    const issues = '/api/repos/' + loginName + '/' + name + '/issues'
    const list = '/api/users/' + loginName + '/repos'
    const title = 'issue-' + randomUUID()
    const command = { title, requestId: randomUUID() }
    const inspect = () => access(a, 'inspect-direct')
    expect(await inspect()).toMatchObject({ status: 'ok', version: 0, directRoles: [] })
    expect(await api(a, '/api/user/repos', create)).toEqual(created)
    const [first, second] = await Promise.all([api(a, issues, command), api(a, issues, command)])
    expect(first).toMatchObject({
      code: 201,
      body: { title, number: 1, locked: false, labels: [], milestone: null, comments: 0 },
    })
    expect(second.body.id).toBe(first.body.id)
    const issue = issues + '/1'
    expect((await api(a, issue, { state: 'closed', expectedVersion: 1 }, 'PATCH')).code).toBe(200)
    expect((await api(a, issue, { state: 'open', expectedVersion: 1 }, 'PATCH')).code).toBe(409)
    expect((await api(a, issue, { state: 'open', expectedVersion: 2 }, 'PATCH')).code).toBe(200)
    const collaborator =
      '/api/repos/' + loginName + '/' + name + '/collaborators/' + (await repositoryOwnerName(uid))
    const changeGrant = (method: 'PUT' | 'DELETE', version: number) =>
      a.request.fetch(collaborator, {
        method,
        headers: { origin: 'http://127.0.0.1:15873', 'if-match': '"' + version + '"' },
        data: method === 'PUT' ? { permission: 'push' } : {},
      })
    expect((await changeGrant('PUT', 0)).status()).toBe(204)
    expect((await a.request.get(collaborator)).status()).toBe(204)
    expect((await api(b, '/api/user/repos?type=member')).body).toContainEqual(
      expect.objectContaining({
        id: repositoryId,
        full_name: loginName + '/' + name,
        releases_url: '/api/repos/' + loginName + '/' + name + '/releases{/id}',
      }),
    )
    expect((await access(a, 'set-role', 0)).status).toBe('conflict')
    expect((await api(b, list)).body).toContainEqual(
      expect.objectContaining({
        name,
        capabilities: {
          ownerSettings: false,
          canWrite: true,
          canManageAccess: false,
          canMaintainSettings: false,
        },
      }),
    )
    expect((await api(b, issues)).body).toMatchObject([{ title }])
    await c.goto('about:blank')
    const assign = { assigneeId: uid, expectedVersion: 3 }
    expect(await api(a, issue, assign, 'PATCH')).toMatchObject({
      code: 200,
      body: { assigneeId: uid },
    })
    expect((await api(a, issue, assign, 'PATCH')).code).toBe(409)
    await b.goto('/notifications')
    const notice = b.getByRole('checkbox', { name: new RegExp(title) })
    await expect(notice).toHaveCount(1)
    await b.reload()
    await expect(notice).toBeVisible()
    const inbox = '/api/repos/' + loginName + '/' + name + '/notifications'
    const headers = { origin: 'http://127.0.0.1:15873' }
    const unread = async () => (await api(b, inbox)).body
    const assignedNotice = expect.objectContaining({
      subject: expect.objectContaining({ title }),
      unread: true,
    })
    expect(await unread()).toContainEqual(assignedNotice)
    expect((await a.request.put(inbox, { headers })).status()).toBe(205)
    expect(
      (
        await b.request.put(inbox, { headers, data: { last_read_at: '2000-01-01T00:00:00Z' } })
      ).status(),
    ).toBe(205)
    expect(await unread()).toContainEqual(assignedNotice)
    expect((await b.request.put(inbox, { headers })).status()).toBe(205)
    expect(await unread()).not.toContainEqual(assignedNotice)
    expect((await api(b, inbox + '?all=true')).body).toContainEqual(
      expect.objectContaining({
        subject: expect.objectContaining({ title }),
        unread: false,
        last_read_at: expect.any(String),
        repository: expect.objectContaining({ name }),
      }),
    )
    const heading = b.getByRole('heading', { name, exact: true })
    await b.goto(path)
    await expect(heading).toBeVisible()
    async function denied(page: Page) {
      expect(await api(page, list)).toEqual({
        code: 403,
        body: { status: 'forbidden', message: 'Forbidden' },
      })
      expect(await api(page, issues)).toEqual({
        code: 404,
        body: { status: 'not-found', message: 'Not Found' },
      })
      await page.goto(path)
      await expect(page.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
      await expect(page.getByText(name, { exact: true })).toHaveCount(0)
    }
    await denied(c)
    await c.goto('/search?term=' + name)
    await expect(c.getByText('No accessible matches', { exact: true })).toBeVisible()
    await expect(c.getByRole('link', { name })).toHaveCount(0)
    const before = await inspect()
    expect(['forbidden', 'not-found']).toContain((await access(c, 'set-role', 1)).status)
    expect([403, 404]).toContain(
      (await api(c, issues, { title: 'denied', requestId: randomUUID() })).code,
    )
    await c.close()
    expect(await inspect()).toEqual(before)
    expect((await api(a, issues)).body).toMatchObject([{ title }])
    expect((await changeGrant('DELETE', 1)).status()).toBe(204)
    expect((await a.request.get(collaborator)).status()).toBe(404)
    // A live invalidation may already have removed the toolbar.
    if (await heading.isVisible()) await b.reload()
    await expect(b.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
    await expect(heading).toHaveCount(0)
    await b.reload()
    await expect(b.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
    await denied(b)
    await b.goto('/notifications')
    await expect(b.getByRole('heading', { name: 'Notifications', exact: true })).toBeVisible()
    await expect(b.getByText('No notifications match the criteria.', { exact: true })).toBeVisible()
    await expect(notice).toHaveCount(0)
    await expect(b.getByText(title, { exact: false })).toHaveCount(0)

    await b.close()
    const fresh = await browser.newPage()
    try {
      expect(await login(fresh, 'Local developer')).toBe(uid)
      await denied(fresh)
    } finally {
      await fresh.close()
    }
    await a.goto(path)
    await expect(a.getByRole('heading', { name, exact: true })).toBeVisible()
    const assignedAtCreation = {
      title: 'assigned-' + randomUUID(),
      requestId: randomUUID(),
      assignee: loginName,
    }
    const accepted = await api(a, issues, assignedAtCreation)
    expect(accepted).toMatchObject({
      code: 201,
      body: { assigneeId: ownerId, number: 2, version: 2 },
    })
    expect(await api(a, issues, assignedAtCreation)).toEqual(accepted)
    expect((await api(a, issues, { ...assignedAtCreation, assignee: null })).code).toBe(409)
    let held = false
    const events = new EventEmitter()
    const delivered = once(events, 'delivered')
    await a.route('**/_serverFn/**', async (route) => {
      const url = new URL(route.request().url())
      const id = Buffer.from(url.pathname.split('/').at(-1) ?? '', 'base64url').toString()
      if (!id.includes('list-repositories') || !url.search.includes(repositoryId))
        return route.continue()
      const response = await route.fetch()
      if (!(await response.text()).includes(name)) return route.fulfill({ response })
      held = true
      await once(events, 'release')
      try {
        await route.fulfill({ response })
      } finally {
        events.emit('delivered')
      }
    })
    await a.getByRole('button', { name: 'Refresh', exact: true }).click()
    await expect.poll(() => held).toBe(true)
    await a.getByRole('button', { name: accountMenu }).click()
    await a.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect(a.getByRole('button', { name: 'Sign in again' })).toBeVisible()
    const hasSession = async () =>
      (await a.context().cookies()).some(
        (cookie) => cookie.name === 'firebase_session' && cookie.httpOnly,
      )
    await expect.poll(hasSession).toBe(false)
    await expect(a.getByText(name, { exact: true })).toHaveCount(0)
    await a.getByRole('button', { name: 'Sign in again' }).click()
    await a
      .getByRole('combobox', { name: '本機模擬的 LINE 使用者' })
      .selectOption({ label: 'Local developer' })
    await a.getByRole('button', { name: '使用 LINE 登入' }).click()
    await expect(a.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
    expect(await hasSession()).toBe(true)
    expect(await sessionUid(a)).toBe(uid)
    events.emit('release')
    await delivered
    await a.unrouteAll({ behavior: 'wait' })
    await expect(a.getByText(name, { exact: true })).toHaveCount(0)
    const stored = await a.evaluate(() => JSON.stringify([localStorage, sessionStorage]))
    expect(stored).not.toContain(name)
    expect(stored).not.toContain(title)
    await a.goto('/home')
    await a.goBack()
    await expect(a.getByRole('alert').filter({ hasText: 'forbidden' })).toBeVisible()
    await denied(a)
  } finally {
    await b.close()
    await c.close()
  }
})

test('enterprise team write ends at unlink and cannot revive on relink', async ({
  page,
  browser,
}) => {
  test.setTimeout(160000)
  const peer = await browser.newPage()
  try {
    const subject = await login(page, 'Local owner')
    await page.goto('about:blank')
    const userId = await login(peer, 'Local developer')
    await peer.goto('about:blank')
    const organizationId = 'organization:' + randomUUID()
    const accountId = 'enterprise:' + randomUUID()
    const teamId = accountId + '/' + randomUUID()
    const owner = 'owners'
    const teams = 'teams'
    const access = 'access'
    const name = 'Linked' + randomUUID().slice(0, 8)
    const ok = async (path: 'owners' | 'access' | 'teams', data: object) => {
      const response = await callOperation(page, path, data)
      expect(response).toMatchObject({ status: 'ok' })
      return response
    }
    await ok(owner, { action: 'create', accountId: organizationId, name })
    await ok(owner, { action: 'create', accountId, organizationId, name: 'Ent' + name })
    expect(
      await callOperation(page, 'membership', {
        action: 'add-member',
        accountId,
        userId,
        expectedVersion: 1,
      }),
    ).toMatchObject({ status: 'ok' })
    await ok(teams, { action: 'create', accountId, teamId, name: 'Ops', expectedVersion: 2 })
    expect(
      await callOperation(page, 'teamRoster', {
        accountId,
        teamId,
        userId,
        action: 'grant',
        expectedVersion: 3,
      }),
    ).toMatchObject({ status: 'ok' })
    const link = { accountId: organizationId, teamId }
    await ok(teams, { ...link, action: 'link', expectedVersion: 2 })
    const org = await repositoryOwnerName(subject, organizationId)
    const {
      body: { repository },
    } = await api(page, '/api/orgs/' + org + '/repos', {
      name,
      requestId: randomUUID(),
    })
    const repositoryId = repository.id
    const target = { organizationId, repositoryId }
    const inspect = () => ok(access, { ...target, action: 'inspect' })
    const settings = await inspect()
    expect(settings.teams).toContainEqual({ id: teamId, name: 'Ops' })
    const grant = {
      ...target,
      teamId,
      action: 'grant',
      role: 'write',
      expectedVersion: settings.version,
      accessVersion: 0,
    }
    const directory = () =>
      ok(access, {
        ownerId: organizationId,
        repositoryId,
        action: 'inspect-direct',
      })
    await ok(access, grant)
    expect((await directory()).effectiveAccess).toContainEqual(
      expect.objectContaining({
        uid: userId,
        role: 'write',
        sources: expect.arrayContaining([{ source: 'team', teamId, role: 'write' }]),
      }),
    )
    expect((await inspect()).repositories[0].teamRoles).toEqual([{ id: teamId, role: 'write' }])
    const path = '/repositories/' + organizationId + '/' + repositoryId
    const issues = '/api/repos/' + org + '/' + name + '/issues'
    const title = 'linked-' + randomUUID()
    expect(await api(peer, issues, { title, requestId: randomUUID() })).toMatchObject({ code: 201 })
    await peer.goto(path)
    await expect(peer.getByRole('heading', { name, exact: true })).toBeVisible()
    await ok(teams, { ...link, action: 'unlink', expectedVersion: settings.version })
    expect((await callOperation(page, access, { ...grant, accessVersion: 1 })).status).toBe(
      'conflict',
    )
    expect((await api(peer, issues)).code).toBe(404)
    await ok(teams, { ...link, action: 'link', expectedVersion: settings.version + 1 })
    expect((await inspect()).repositories[0].teamRoles).toEqual([])
    expect((await api(peer, issues)).body).toMatchObject([{ title }])
    expect((await directory()).effectiveAccess).toContainEqual(
      expect.objectContaining({ uid: userId, role: 'read' }),
    )
  } finally {
    await peer.close()
  }
})
