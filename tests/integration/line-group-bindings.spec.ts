import { expect, test } from '@playwright/test'
import { mockToken } from '../../mocks/config/mock-values.ts'
import { groupLookupWebhook } from '../../mocks/fixtures/line-webhook.ts'
import { loginWithLine, readAccountId } from '../support/browser-firebase.ts'
import { createBindingScopes } from '../support/line-binding-scopes.ts'

test('LINE 群組綁定依目前身分及資源授權，拒絕後保留原綁定', async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin
  const headers = { origin }
  await loginWithLine(request, origin, mockToken)
  const subject = await readAccountId(request, origin)
  const { organization, enterprise, enterpriseTeam, groupId, scopes } = await createBindingScopes(
    request,
    origin,
    subject,
  )
  const { adminFirestore } =
    await import('../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts')
  const db = adminFirestore()
  for (const { kind, id } of scopes) {
    await test.step(kind + ' ' + id, async () => {
      const resource = { kind, id }
      const call = (data: object) =>
        request.post('/api/line/group-notifications', {
          headers,
          data: { resource, ...data },
        })
      async function inspect() {
        const response = await call({ action: 'inspect' })
        expect(response.status(), await response.text()).toBe(200)
        return response.json()
      }
      async function change(data: object) {
        const response = await call({ groupId, ...data })
        expect(response.status(), await response.text()).toBe(200)
      }
      async function denied(statuses: Array<number>) {
        for (const data of [
          { action: 'inspect' },
          { action: 'set-state', groupId, enabled: false },
          { action: 'remove', groupId },
        ]) {
          const response = await call(data)
          expect(statuses).toContain(response.status())
          expect(await response.text()).not.toContain(groupId)
        }
      }
      async function lookup() {
        const { body, signature } = groupLookupWebhook(groupId)
        const result = await request.post('/api/line/webhook', {
          headers: { 'x-line-signature': signature },
          data: body,
        })
        expect(result.status()).toBe(200)
      }
      await lookup()
      const mismatch = await call({ action: 'bind', groupId, expectedSubject: subject + '-other' })
      expect(mismatch.status()).toBe(403)
      expect((await inspect()).bindings).toEqual([])
      await change({ action: 'bind' })
      const active = await inspect()
      expect(active.bindings).toMatchObject([{ groupId, state: 'active', present: true }])
      const rejected = await call({
        action: 'remove',
        groupId,
        expectedSubject: subject + '-other',
      })
      expect(rejected.status()).toBe(403)
      expect(await inspect()).toEqual(active)
      if (kind === 'Repository') expect(active.available).toContain('check-in-out')
      else expect(active.available).toEqual([])
      await change({ action: 'set-state', enabled: false, expectedSubject: subject })
      expect((await inspect()).bindings).toMatchObject([{ groupId, state: 'disabled' }])
      await change({ action: 'set-state', enabled: true })
      expect(await inspect()).toEqual(active)

      if (kind === 'User') {
        expect((await request.delete('/api/firebase-session', { headers })).status()).toBe(204)
        await denied([401])
        await loginWithLine(request, origin, mockToken)
      } else {
        const owner = db
          .collection('accounts')
          .doc(kind === 'Enterprise' || id === enterpriseTeam ? enterprise : organization)
        const owners = (await owner.get()).get('directOwners')
        await owner.update({ directOwners: [] })
        try {
          await denied([403])
        } finally {
          await owner.update({ directOwners: owners })
        }
      }
      expect(await inspect()).toEqual(active)
      const collection = {
        User: 'users',
        Repository: 'repositories',
        Project: 'projects',
        Team: 'accounts',
        Enterprise: 'accounts',
        Organization: 'accounts',
      }[kind]
      const ref = db.collection(collection).doc(kind === 'Team' ? id.split('/')[0] : id)
      const before = (await ref.get()).data()!
      if (kind === 'Team') await ref.update({ teams: [] })
      else await ref.delete()
      try {
        await denied([401, 404])
      } finally {
        await ref.set(before)
      }
      // Project 以文件建立時間區分世代，重建後必須重新查核及綁定。
      if (kind === 'Project') {
        expect((await inspect()).bindings).toEqual([])
        await lookup()
        await change({ action: 'bind' })
      }
      expect(await inspect()).toEqual(active)
      await change({ action: 'remove' })
      expect((await inspect()).bindings).toEqual([])
      // 每筆成功異動只寫一次，拒絕操作不留下異動紀錄。
      const audit = await db
        .collection('lineGroupBindingChanges')
        .where('groupId', '==', groupId)
        .get()
      const changes = audit.docs
        .map((doc) => doc.data())
        .filter((row) => row.resource.kind === kind && row.resource.id === id)
      const actions = ['bind', 'set-state', 'set-state', 'remove']
      if (kind === 'Project') actions.push('bind')
      expect(
        changes
          .map((row) => row.action)
          .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)),
      ).toEqual(actions.sort((left, right) => (left < right ? -1 : left > right ? 1 : 0)))
      for (const row of changes) expect(row.subject).toBe(subject)
    })
  }
})
