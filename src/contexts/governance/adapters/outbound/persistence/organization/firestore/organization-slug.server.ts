import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { initialAddress } from '../../../../../contracts/organization-persistence.api.ts'
import type {
  ChildScope,
  SlugStore,
} from '../../../../../contracts/organization-persistence.api.ts'
import { parseSlug } from '../../../../../../../core/resource/resource-namespace.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

export function firestoreSlugs(scope: TransactionScope): SlugStore {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = (...parts: Array<string>) => db.collection('accountSlugs').doc(stableTupleKey(parts))
  const read = async (...parts: Array<string>) => (await transaction.get(ref(...parts))).data()
  return {
    async binding(key) {
      const row = await read('binding', key)
      if (!row) return null
      if (
        typeof row.id !== 'string' ||
        !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(row.id) ||
        typeof row.generation !== 'string'
      )
        throw Error('Invalid slug binding')
      return { id: row.id, generation: row.generation }
    },
    async current(key) {
      const row = await read('current', key)
      if (!row) return
      if (
        typeof row.name !== 'string' ||
        parseSlug(row.name) !== row.name ||
        !Number.isSafeInteger(row.version) ||
        row.version < 1
      )
        throw Error('Invalid current slug')
      return { name: row.name, version: row.version }
    },
    async receipt(subject, requestId) {
      const row = await read('receipt', subject, requestId)
      if (!row) return
      const { target, expectedVersion, name, version } = row
      if (
        !target ||
        typeof target.id !== 'string' ||
        !Number.isSafeInteger(expectedVersion) ||
        expectedVersion < 0 ||
        !Number.isSafeInteger(version) ||
        version < 1 ||
        (version !== expectedVersion && version !== expectedVersion + 1) ||
        typeof name !== 'string' ||
        parseSlug(name) !== name
      )
        throw Error('Invalid slug receipt')
      return { target, expectedVersion, name, version }
    },
    reserve(key, value) {
      transaction.create(ref('binding', key), value)
    },
    update(key, value) {
      transaction.set(ref('current', key), value)
    },
    record(subject, requestId, value) {
      transaction.create(ref('receipt', subject, requestId), value)
    },
  }
}

export async function prepareInitialSlug(
  scope: ChildScope,
  binding: { id: string; generation: string },
  displayName: string,
  store: SlugStore,
) {
  const entry = initialAddress(scope, binding, displayName)
  if (!entry || (await store.current(entry.target.id)) || (await store.binding(entry.key))) return
  return () => {
    store.reserve(entry.key, binding)
    store.update(entry.target.id, { name: entry.name, version: 1 })
  }
}
