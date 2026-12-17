import { expect } from '@playwright/test'
import { loginWithLine, scopedTest as test } from '../support/browser-firebase.ts'

test(
  '跨所有者收錄重新驗證來源授權並保護 Issue 版本',
  { tag: '@isolated' },
  async ({ playwright, page, baseURL, request, actorScope }) => {
    const headers = { origin: new URL(baseURL!).origin }
    const other = await playwright.request.newContext({ baseURL, extraHTTPHeaders: headers })
    try {
      const post = (path: string, data: object) => request.post('/api/' + path, { headers, data })
      const memberPost = (path: string, data: object) => other.post('/api/' + path, { data })
      const subject = await loginWithLine(request, headers.origin, actorScope[1].token)
      const memberId = await loginWithLine(other, headers.origin, actorScope[0].token)
      const organization = () => 'organization:' + crypto.randomUUID()
      const sourceOrg = organization(),
        projectOrg = organization()
      for (const accountId of [sourceOrg, projectOrg]) {
        expect(
          (
            await post('account/manage-owners', { action: 'create', accountId, name: accountId })
          ).ok(),
        ).toBe(true)
        expect(
          (
            await post('iam/change-owner-eligibility', {
              action: 'add-member',
              accountId,
              userId: memberId,
              expectedVersion: 1,
            })
          ).ok(),
        ).toBe(true)
      }
      const repo = await post('repository/', { name: 'work', ownerId: sourceOrg })
      expect(repo.ok()).toBe(true)
      const repositoryId = (await repo.json()).repository.id
      const ownerIssues = (owner: string) =>
        'repositories/' +
        encodeURIComponent(owner) +
        '/' +
        encodeURIComponent(repositoryId) +
        '/issues/'
      const resourceIssues = ownerIssues(sourceOrg)
      expect(
        (
          await request.get(
            '/api/' + resourceIssues + '?' + new URLSearchParams({ expectedSubject: memberId }),
          )
        ).status(),
      ).toBe(403)
      expect(
        (
          await post(resourceIssues, {
            expectedSubject: memberId,
            title: 'stale session',
            requestId: crypto.randomUUID(),
          })
        ).status(),
      ).toBe(403)

      const project = await post('project/create-project', {
        organizationId: projectOrg,
        title: 'Plan',
        requestId: crypto.randomUUID(),
      })
      expect(project.ok()).toBe(true)
      const projectId = (await project.json()).project.id
      const create = {
        title: 'Source only',
        requestId: crypto.randomUUID(),
      }
      expect((await post(resourceIssues, { ...create, action: 'create' })).status()).toBe(400)
      expect((await request.get('/api/' + resourceIssues + '?detailNumber=1')).status()).toBe(400)
      const pair = await Promise.all([post(resourceIssues, create), post(resourceIssues, create)])
      expect(pair.map((response) => response.status())).toEqual([201, 201])
      const issue = (await pair[0].json()).issue
      expect((await pair[1].json()).issue.id).toBe(issue.id)
      expect((await request.get('/api/' + ownerIssues(projectOrg), { headers })).status()).toBe(404)
      expect(
        (
          await post(ownerIssues(projectOrg), { ...create, requestId: crypto.randomUUID() })
        ).status(),
      ).toBe(404)
      const resourceCreate = await post(resourceIssues, {
        title: create.title,
        requestId: create.requestId,
      })
      expect(resourceCreate.status()).toBe(201)
      expect((await resourceCreate.json()).issue).toEqual(issue)
      expect((await post(resourceIssues, { ...create, title: 'Changed intent' })).status()).toBe(
        409,
      )
      const issuePath = '/api/' + resourceIssues + issue.number
      const patch = (data: object) => request.patch(issuePath, { headers, data })
      const assign = { assigneeId: subject, expectedVersion: 1 }
      expect((await other.patch(issuePath, { data: assign })).status()).toBe(403)
      expect((await patch(assign)).status()).toBe(200)
      expect(
        (await other.patch(issuePath, { data: { state: 'closed', expectedVersion: 2 } })).status(),
      ).toBe(403)
      expect((await patch({ state: 'closed', expectedVersion: 1 })).status()).toBe(409)
      expect(
        (
          await patch({ state: 'closed', state_reason: 'not_planned', expectedVersion: 2 })
        ).status(),
      ).toBe(200)
      expect((await patch({ state: 'open', expectedVersion: 3 })).status()).toBe(200)
      expect((await patch({ assigneeId: null, expectedVersion: 4 })).status()).toBe(200)
      expect((await (await post(resourceIssues, create)).json()).issue).toEqual(issue)
      const comment = { body: 'One shared comment', requestId: crypto.randomUUID() }
      const resourceComment = await post(resourceIssues + issue.number + '/comments', comment)
      expect(resourceComment.status()).toBe(201)
      const replay = await post(resourceIssues + issue.number + '/comments', comment)
      expect(replay.status()).toBe(201)
      expect(await replay.json()).toEqual(await resourceComment.json())
      const readBack = await request.get(issuePath, { headers })
      expect(readBack.status()).toBe(200)
      const readResult = await readBack.json()
      expect(readResult.issues[0].timelineEvents).toHaveLength(4)
      expect(readResult.issues).toEqual([
        expect.objectContaining({
          id: issue.id,
          comments: [
            expect.objectContaining({
              body: comment.body,
              authorId: subject,
              createdAt: expect.any(Number),
            }),
          ],
          timelineEvents: expect.arrayContaining([
            expect.objectContaining({
              type: 'issue.assigned',
              actorId: subject,
              recipientId: subject,
              occurredAt: expect.any(Number),
            }),
            expect.objectContaining({
              type: 'issue.closed',
              actorId: subject,
              reason: 'not_planned',
              occurredAt: expect.any(Number),
            }),
            expect.objectContaining({
              type: 'issue.reopened',
              actorId: subject,
              occurredAt: expect.any(Number),
            }),
            expect.objectContaining({
              type: 'issue.unassigned',
              recipientId: subject,
              actorId: subject,
              occurredAt: expect.any(Number),
            }),
          ]),
        }),
      ])
      const add = { action: 'add', projectId, issueId: issue.id }
      const linked = await Promise.all([
        post('project/manage-issue-items', add),
        post('project/manage-issue-items', add),
      ])
      expect(linked.map((response) => response.status())).toEqual([200, 200])
      const { itemId } = await linked[0].json()
      expect(await linked[1].json()).toMatchObject({ itemId })
      await page.context().addCookies((await request.storageState()).cookies)
      await page.goto('/')
      const rpc = (data: object) =>
        page.evaluate(async (inputData) => {
          const root = '/src/routes/functions/project/project-item/'
          const { run } = await import(root + 'manage-issue-items.functions.ts')
          return run({ data: inputData })
        }, data)
      expect(await rpc(add)).toEqual({ status: 'ok', itemId })
      expect(
        (
          await post('project/manage-issue-items', {
            action: 'remove',
            projectId,
            issueId: issue.id,
          })
        ).status(),
      ).toBe(400)
      const list = async () =>
        (await memberPost('project/list-my-projects', { organizationId: projectOrg })).json()
      expect(await list()).toMatchObject({
        projects: [{ items: [{ id: itemId, issueId: issue.id, kind: 'issue' }] }],
      })
      expect(
        (
          await post('iam/change-owner-eligibility', {
            action: 'remove-member',
            accountId: sourceOrg,
            expectedVersion: 2,
            userId: memberId,
          })
        ).ok(),
      ).toBe(true)
      expect(await list()).toMatchObject({ projects: [{ items: [] }] })
      expect((await other.get(issuePath)).status()).toBe(404)
      expect((await other.get('/api/' + resourceIssues)).status()).toBe(404)
      expect(
        (
          await post('repository/manage', {
            organizationId: sourceOrg,
            id: repositoryId,
            action: 'delete',
          })
        ).status(),
      ).toBe(409)
      const remove = { action: 'remove', projectId, itemId }
      const removed = await post('project/manage-issue-items', remove)
      expect(removed.status()).toBe(200)
      expect(await removed.json()).toEqual({ status: 'ok' })
      expect(await rpc(remove)).toEqual({ status: 'not-found' })
      expect(await (await request.get('/api/' + resourceIssues)).json()).toMatchObject({
        issues: [{ id: issue.id }],
      })
    } finally {
      await other.dispose()
    }
  },
)
