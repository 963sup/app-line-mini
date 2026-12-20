import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { parseUsername } from '../../../../../../../core/resource/resource-namespace.core.ts'
import { usernameTarget } from '../../../../../contracts/organization-public.api.ts'
import type {
  UsernameStore,
  UsernameTarget,
} from '../../../../../contracts/organization-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

function storedTarget(data: unknown) {
  const target = usernameTarget(data)
  if (!target) throw Error('Invalid username binding')
  return target
}

function isStoredUsernameVersion(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/** One immutable document per normalized name. Authentication and source decisions stay outside this adapter. */
export function firestoreUsernames(scope: TransactionScope): UsernameStore {
  const { db, transaction } = firestoreTransaction(scope)
  const account = ({ kind, id }: UsernameTarget) =>
    (kind === 'User' ? db.collection('users') : db.collection('accounts')).doc(id)
  const names = db.collection('accountUsernames')
  const receipt = (subject: string, requestId: string) =>
    db.collection('accountUsernameReceipts').doc(stableTupleKey([subject, requestId]))
  return {
    async account(target) {
      const doc = await transaction.get(account(target))
      if (!doc.exists) return undefined
      const value = doc.get('username')
      if (
        value !== undefined &&
        (!value ||
          typeof value.name !== 'string' ||
          parseUsername(value.name) !== value.name ||
          !isStoredUsernameVersion(value.version))
      )
        throw Error('Invalid account username state')
      const current =
        value === undefined
          ? { name: null, version: 0 }
          : { name: value.name as string, version: value.version as number }
      if (target.kind === 'User') return { current }
      const members = doc.get('members'),
        directOwners = doc.get('directOwners')
      if (!Array.isArray(members) || !Array.isArray(directOwners))
        throw Error('Invalid organization roster')
      return { current, ownership: { members, directOwners } }
    },
    async binding(name) {
      const doc = await transaction.get(names.doc(name))
      return doc.exists ? storedTarget(doc.data()) : null
    },
    async receipt(subject, requestId) {
      const data = (await transaction.get(receipt(subject, requestId))).data()
      if (!data) return undefined
      const { target, name, expectedVersion, version } = data
      if (
        typeof name !== 'string' ||
        parseUsername(name) !== name ||
        !isStoredUsernameVersion(version) ||
        !Number.isSafeInteger(expectedVersion) ||
        expectedVersion < 0 ||
        (version !== expectedVersion && version !== expectedVersion + 1)
      )
        throw Error('Invalid username receipt')
      return {
        target: storedTarget(target),
        name,
        expectedVersion,
        version,
      }
    },
    reserve(name, target) {
      transaction.create(names.doc(name), target)
    },
    update(target, current) {
      transaction.update(account(target), { username: current })
    },
    record(subject, requestId, result) {
      transaction.create(receipt(subject, requestId), result)
    },
  }
}
