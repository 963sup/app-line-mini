import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { WorkPreferenceStore } from '../../../../contexts/iam/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'

export function workPreferenceStore(scope: TransactionScope, subject: string): WorkPreferenceStore {
  const { db, transaction } = firestoreTransaction(scope)
  const ref = db.collection('users').doc(subject)
  return {
    async read() {
      const doc = await transaction.get(ref)
      if (!doc.exists) return
      const raw: unknown = doc.get('workPreference')
      if (raw === undefined) return { version: 0, target: null }
      if (
        !raw ||
        typeof raw !== 'object' ||
        !('version' in raw) ||
        typeof raw.version !== 'number' ||
        !Number.isSafeInteger(raw.version) ||
        raw.version < 0 ||
        !('target' in raw)
      )
        throw Error('Invalid preference revision')
      const { version, target } = raw
      if (target === null) return { version, target }
      if (
        !target ||
        typeof target !== 'object' ||
        !('repositoryId' in target) ||
        typeof target.repositoryId !== 'string' ||
        !/^[a-f0-9-]{36}$/i.test(target.repositoryId) ||
        !('ownerGeneration' in target) ||
        typeof target.ownerGeneration !== 'number' ||
        !Number.isSafeInteger(target.ownerGeneration) ||
        target.ownerGeneration < 0
      )
        throw Error('Invalid preference target')
      return {
        version,
        target: { repositoryId: target.repositoryId, ownerGeneration: target.ownerGeneration },
      }
    },
    save(value) {
      transaction.update(ref, { workPreference: value })
    },
  }
}
