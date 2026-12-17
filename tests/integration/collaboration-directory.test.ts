import test from 'node:test'
import assert from 'node:assert/strict'
import { adminFirestore } from '../../src/infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  listCollaborativeRepositoriesForActor,
  listGlobalResourcesForActor,
} from '../../src/bootstrap/operations/account/all/list-global-resources.server.ts'
import { performActivity } from '../../src/bootstrap/operations/repository/activity.server.ts'
import { repositoryEventBus } from '../../src/bootstrap/events/repository-event-bus.server.ts'

void test('collaboration excludes summary grants before pagination and never grants participation', async () => {
  const db = adminFirestore()
  const subject = crypto.randomUUID()
  const actor = { subject }
  const ownerId = 'organization:' + crypto.randomUUID()
  const batch = db.batch()
  batch.set(db.doc('accounts/' + ownerId), {
    name: 'Org',
    members: [],
    directOwners: [],
    version: 1,
  })
  for (let i = 0; i < 22; i++)
    batch.set(db.doc('repositories/a' + subject + i), {
      name: 'summary',
      ownerId,
      directReaders: [subject],
    })
  const roles = ['read', 'triage', 'write', 'maintain', 'admin']
  const ids = roles.map((role) => 'z' + subject + role).sort()
  for (const role of roles)
    batch.set(db.doc('repositories/z' + subject + role), {
      name: role,
      ownerId,
      archived: false,
      directRoles: [{ uid: subject, role }],
    })
  await batch.commit()
  const browse = await listGlobalResourcesForActor(actor, { subject, kind: 'repository' })
  assert.ok(browse.status === 'ok' && browse.coverage === 'continuing')
  assert.equal(browse.items.length, 20)
  const list = async () => {
    const result = await listCollaborativeRepositoriesForActor(actor)
    assert.ok(result.status === 'ok' && result.coverage === 'complete')
    return result.items.map((item) => item.id)
  }
  assert.deepEqual(await list(), ids)
  for (const repositoryId of ids) {
    assert.equal(
      (
        await performActivity(
          actor,
          {
            ownerId,
            repositoryId,
            action: 'check-in',
            requestId: crypto.randomUUID(),
            expectedOwnerGeneration: 0,
          },
          repositoryEventBus(),
        )
      ).status,
      'forbidden',
    )
    await db
      .doc('repositories/' + repositoryId)
      .update({ directRoles: [], directReaders: [subject] })
  }
  assert.deepEqual(await list(), [])
})
