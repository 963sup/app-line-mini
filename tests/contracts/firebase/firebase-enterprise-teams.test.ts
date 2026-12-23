import { test } from 'node:test'
import assert from 'node:assert/strict'
import '../../../mocks/firebase/firebase-require-emulators.mock.ts'
import { adminFirestore } from '../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { teamRecipients } from '../../../src/bootstrap/operations/account/account-collaboration.server.ts'
import { firestoreUnitOfWork } from '../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { firestoreOwnership } from '../../../src/contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import { FieldPath } from 'firebase-admin/firestore'

await test('enforces team generations and revokes recipients on unlink', async (t) => {
  const db = adminFirestore()
  t.after(() => db.terminate())
  const existing = await db
    .collection('accounts')
    .orderBy(FieldPath.documentId())
    .startAfter('enterprise:')
    .endBefore('enterprise;')
    .select()
    .limit(1)
    .get()
  assert(existing.empty, 'Run with a fresh, isolated emulator')

  const id = 'enterprise:' + crypto.randomUUID()
  const org = 'organization:' + crypto.randomUUID()
  const account = db.collection('accounts').doc(id)
  const scope = db.collection('accounts').doc(org)
  const facts = { members: ['a', 'b'], directOwners: ['a'], version: 1, name: 'Scope' }
  await account.create({ ...facts, teams: [] })
  await scope.create({ ...facts, enterpriseId: id, linkedTeams: [] })
  const next = {
    ownerAccountId: id,
    id: id + '/' + crypto.randomUUID(),
    members: ['b'],
    incarnation: crypto.randomUUID(),
    visible: true,
    name: 'Platform SRE',
  }
  const store = firestoreOwnership(db)
  for (const invalid of [
    { ...next, incarnation: '' },
    { ...next, parentTeamId: next.id },
    { ...next, visible: false },
    { ...next, maintainers: ['a'] },
  ]) {
    assert.equal(await store.save(id, 1, { teams: [invalid] }), false)
  }
  assert(await store.save(id, 1, { teams: [next] }))
  await scope.update({ version: 2, linkedTeams: [next.id], teamLinkVersions: { [next.id]: 2 } })
  const recipients = () =>
    firestoreUnitOfWork(db).run((tx) => teamRecipients(tx, org, 'a', '@/ent:platform-sre'))
  assert.deepEqual(await recipients(), ['b'])
  await scope.update({ teamLinkVersions: {}, linkedTeams: [] })
  assert.deepEqual(await recipients(), [])
  console.log('Team slug generation and enterprise unlink passed')
})
