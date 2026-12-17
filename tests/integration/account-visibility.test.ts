import assert from 'node:assert/strict'
import test from 'node:test'
import * as v from 'valibot'
import { firestoreTest } from '../support/firestore.ts'
import { accountOwnershipStore } from '../../src/bootstrap/operations/account/ownership/ownership-store.server.ts'
import { mayManageOwners } from '../../src/bootstrap/operations/iam/account-access.server.ts'
import {
  manageOwners,
  ownershipServices,
  readPublicAccountSummary,
} from '../../src/contexts/account/contracts/application.ts'
import { contract } from '../../src/contexts/account/contracts/operations/ownership/manage-owners.contract.ts'

void test('直接 Owner 以版本控制獨立公開名稱，撤銷與未公開同樣不可見', async (t) => {
  const db = firestoreTest(t)
  const store = accountOwnershipStore(db)
  const services = ownershipServices(store, mayManageOwners, () => Promise.resolve(false))
  const publicAccountSummary = ({ accountId }: { accountId: string }) =>
    readPublicAccountSummary(accountId, store.read)
  const manageOwnersForActor = (
    { subject }: { subject: string },
    input: Parameters<typeof manageOwners>[1],
  ) => manageOwners(subject, input, services)
  const org = 'organization:' + crypto.randomUUID()
  const enterprise = 'enterprise:' + crypto.randomUUID()
  for (const accountId of [org, enterprise]) {
    const ref = db.collection('accounts').doc(accountId)
    const row = {
      version: 1,
      name: '名稱',
      members: ['owner', 'member'],
      directOwners: ['owner', 'former'],
      ...(accountId === org && { enterpriseId: enterprise }),
    }
    await ref.set(row)
    const read = () => publicAccountSummary({ accountId })
    const hidden = { status: 'not-found' }
    assert.deepEqual(await read(), hidden)
    const input = { action: 'visibility', accountId, visible: true, expectedVersion: 1 } as const
    assert.ok(v.is(contract.input, input))
    assert.ok(!v.is(contract.input, { ...input, visible: 'false' }))
    for (const subject of ['member', 'former', 'stranger'])
      assert.equal((await manageOwnersForActor({ subject }, input)).status, 'forbidden')
    assert.deepEqual((await ref.get()).data(), row)
    const owner = { subject: 'owner' }
    const both = await Promise.all([
      manageOwnersForActor(owner, input),
      manageOwnersForActor(owner, input),
    ])
    assert.deepEqual(both.map((x) => x.status).sort(), ['conflict', 'ok'])
    assert.deepEqual(await read(), { status: 'ok', title: '名稱' })
    assert.deepEqual(
      await publicAccountSummary({ accountId: accountId === org ? enterprise : org }),
      hidden,
    )
    assert.equal(
      (await manageOwnersForActor(owner, { ...input, expectedVersion: 2, visible: false })).status,
      'ok',
    )
    assert.equal((await manageOwnersForActor(owner, input)).status, 'conflict')
    assert.deepEqual(await read(), hidden)
    assert.deepEqual((await ref.get()).data(), { ...row, version: 3, visible: false })
  }
})
