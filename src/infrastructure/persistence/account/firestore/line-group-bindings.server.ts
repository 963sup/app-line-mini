import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { resourceRefKey } from '../../../../core/resource/ref.ts'
import { queryDocuments } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import {
  activateGroupBinding,
  canConsumeGroupLookup,
  presentSinceLookup,
} from '../../../../contexts/account/contracts/persistence.ts'
import { createHash, randomUUID } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  GroupBinding,
  LineBindingInput,
} from '../../../../contexts/account/contracts/persistence.ts'
import type { ResourceScope } from '../../../../core/resource/scope.ts'

const hash = (value: string) => createHash('sha256').update(value).digest('hex')

export function lineGroupBindings(db: Firestore) {
  const records = db.collection('lineGroupBindings')
  const departures = db.collection('lineGroupDepartures')
  const bindingRef = (resource: ResourceScope, groupId: string) =>
    records.doc(hash(JSON.stringify([resourceRefKey(resource), groupId])))
  const lookup = (subject: string, groupId: string) =>
    db.collection('lineGroupLookups').doc(hash(JSON.stringify([subject, groupId])))

  async function isPresent(
    { groupId, capturedAt }: Pick<GroupBinding, 'groupId' | 'capturedAt'>,
    tx: Transaction,
  ) {
    const departure = await tx.get(departures.doc(groupId))
    const departedAt = departure.get('timestamp')
    return presentSinceLookup(departedAt, capturedAt)
  }

  return {
    recordChange(
      tx: Transaction,
      input: Exclude<LineBindingInput, { action: 'inspect' }>,
      subject: string,
      ownerId: string,
      occurredAt: number,
    ) {
      tx.create(db.collection('lineGroupBindingChanges').doc(), {
        ...input,
        subject,
        ownerId,
        occurredAt,
      })
    },
    async list(resource: ResourceScope, tx: Transaction, groupId?: string) {
      const query = records.where('scope', '==', resourceRefKey(resource))
      const docs = groupId
        ? (await tx.get(query.where('groupId', '==', groupId).limit(1))).docs
        : await queryDocuments(tx, query)
      return docs.map((doc) => doc.data() as GroupBinding)
    },
    async forGroup(groupId: string, tx: Transaction) {
      const docs = await queryDocuments(tx, records.where('groupId', '==', groupId))
      return docs
        .map((doc) => doc.data() as GroupBinding)
        .filter((row) => typeof row.resource === 'object' && Boolean(row.resource))
    },
    isPresent,
    async identify(subject: string, groupId: string, timestamp: number) {
      const ref = lookup(subject, groupId)
      await runFirestoreTransaction(db, async (tx) => {
        const previous = (await tx.get(ref)).get('timestamp')
        if (typeof previous !== 'number' || previous < timestamp) tx.set(ref, { timestamp })
      })
    },
    async bind(
      tx: Transaction,
      input: Pick<
        GroupBinding,
        'resource' | 'ownerId' | 'incarnation' | 'groupId' | 'subject' | 'capabilities'
      >,
      now: number,
    ) {
      const ref = lookup(input.subject, input.groupId)
      const verification = await tx.get(ref)
      const capturedAt = verification.get('timestamp')
      if (!canConsumeGroupLookup(verification.get('used'), capturedAt, now)) return false
      const binding = activateGroupBinding(input, capturedAt, now, randomUUID())
      if (!(await isPresent(binding, tx))) return false
      tx.set(bindingRef(input.resource, input.groupId), {
        ...binding,
        scope: resourceRefKey(input.resource),
      })
      tx.update(ref, { used: true })
      return true
    },
    update(tx: Transaction, binding: GroupBinding, renewDeliveryRevision: boolean) {
      tx.update(bindingRef(binding.resource, binding.groupId), {
        ...binding,
        revision: renewDeliveryRevision ? randomUUID() : binding.revision,
      })
    },
    remove(tx: Transaction, resource: ResourceScope, groupId: string) {
      tx.delete(bindingRef(resource, groupId))
    },
    async leave(groupId: string, timestamp: number) {
      await runFirestoreTransaction(db, async (tx) => {
        const ref = departures.doc(groupId)
        const previous = (await tx.get(ref)).get('timestamp')
        if (typeof previous !== 'number' || previous < timestamp) tx.set(ref, { timestamp })
      })
    },
  }
}
/** Bind settings and candidate reads to the current attempt only. */
export function bindingSettingsInScope(scope: TransactionScope) {
  const { db, transaction } = firestoreTransaction(scope)
  const store = lineGroupBindings(db)
  return {
    forGroup: (groupId: string) => store.forGroup(groupId, transaction),
    recordChange: (
      input: Exclude<LineBindingInput, { action: 'inspect' }>,
      subject: string,
      ownerId: string,
      occurredAt: number,
    ) => store.recordChange(transaction, input, subject, ownerId, occurredAt),
    bindings: (resource: ResourceScope, groupId?: string) =>
      store.list(resource, transaction, groupId),
    isPresent: (binding: Parameters<typeof store.isPresent>[0]) =>
      store.isPresent(binding, transaction),
    bind: (input: Parameters<typeof store.bind>[1], decisionTime: number) =>
      store.bind(transaction, input, decisionTime),
    update: (binding: GroupBinding, renewDeliveryRevision: boolean) =>
      store.update(transaction, binding, renewDeliveryRevision),
    remove: (resource: ResourceScope, groupId: string) =>
      store.remove(transaction, resource, groupId),
  }
}
