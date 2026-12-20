import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { resourceRefKey } from '../../../../../../../core/resource/resource-ref.core.ts'
import { queryDocuments } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import {
  activateGroupBinding,
  advancesGroupEvidence,
  canConsumeGroupLookup,
  presentSinceLookup,
} from '../../../../../contracts/channel-persistence.api.ts'
import { createHash, randomUUID } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  GroupBinding,
  GroupBindingSettings,
} from '../../../../../contracts/channel-persistence.api.ts'
import type { ResourceScope } from '../../../../../../../core/resource/resource-scope.core.ts'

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
    // Map a malformed document to null. Only an absent record means no known departure.
    const departedAt = departure.exists ? (departure.get('timestamp') ?? null) : undefined
    return presentSinceLookup(departedAt, capturedAt)
  }

  return {
    recordChange(
      tx: Transaction,
      input: Parameters<GroupBindingSettings['recordChange']>[0],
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
        if (advancesGroupEvidence(previous, timestamp))
          tx.set(ref, { timestamp, purpose: 'bind', used: false })
      })
    },
    async bind(tx: Transaction, input: Parameters<GroupBindingSettings['bind']>[0], now: number) {
      const ref = lookup(input.subject, input.groupId)
      const verification = await tx.get(ref)
      const capturedAt = verification.get('timestamp')
      if (
        !canConsumeGroupLookup(
          verification.get('used'),
          capturedAt,
          now,
          verification.get('purpose'),
        )
      )
        return false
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
        if (advancesGroupEvidence(previous, timestamp)) tx.set(ref, { timestamp })
      })
    },
  }
}
/** Bind settings and candidate reads to the current attempt only. */
export function bindingSettingsInScope(scope: TransactionScope): GroupBindingSettings & {
  forGroup: (groupId: string) => Promise<Array<GroupBinding>>
} {
  const { db, transaction } = firestoreTransaction(scope)
  const store = lineGroupBindings(db)
  return {
    forGroup: (groupId) => store.forGroup(groupId, transaction),
    recordChange: (...args) => store.recordChange(transaction, ...args),
    bindings: (resource, groupId) => store.list(resource, transaction, groupId),
    isPresent: (binding) => store.isPresent(binding, transaction),
    bind: (input, decisionTime) => store.bind(transaction, input, decisionTime),
    update: (binding, renewDeliveryRevision) =>
      store.update(transaction, binding, renewDeliveryRevision),
    remove: (resource, groupId) => store.remove(transaction, resource, groupId),
  }
}
