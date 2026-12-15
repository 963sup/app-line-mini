import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { FieldValue } from 'firebase-admin/firestore'
import {
  activeProfileStatus,
  isInterfaceLocale,
  profileStatusDurations,
} from '../../../../contexts/account/contracts/persistence.ts'
import type {
  InterfaceLocale,
  ProfileStatus,
  ProfileStatusCommand,
} from '../../../../contexts/account/contracts/persistence.ts'
import { firestoreOwnership } from '../../../../infrastructure/persistence/account/firestore/ownership.server.ts'
import { deleteLineIdentity } from '../../../../infrastructure/persistence/account/firestore/line-identity.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  firestoreTransaction,
  withFirestoreTransactionScope,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { identityDeletions } from '../../../../infrastructure/persistence/account/firestore/identity-deletions.server.ts'

type ProfileRemovalSources = {
  hasOwnedProjects: (scope: TransactionScope, uid: string) => Promise<boolean>
  hasOwnedRepositories: (scope: TransactionScope, uid: string) => Promise<boolean>
  prepareRepositoryAccountRemoval: (
    scope: TransactionScope,
    uid: string,
  ) => Promise<{ apply: () => void }>
  prepareThreadRemoval: (scope: TransactionScope, uid: string) => Promise<() => void>
}

export async function renameFirestoreProfile(
  uid: string,
  displayName: string,
  bio?: string,
  details?: { company?: string; location?: string; avatarUrl?: string },
) {
  const firestore = adminFirestore()
  const reference = firestore.collection('users').doc(uid)
  return runFirestoreTransaction(firestore, async (transaction) => {
    if (!(await transaction.get(reference)).exists) return false
    transaction.update(reference, {
      displayName,
      ...details,
      ...(bio === undefined ? {} : { bio }),
    })
    return true
  })
}

/** Read only the private locale, joining the caller's transaction when supplied. */
export async function readFirestoreInterfaceLocale(uid: string, scope?: TransactionScope) {
  const handles = scope ? firestoreTransaction(scope) : undefined
  const ref = (handles?.db ?? adminFirestore()).collection('users').doc(uid)
  const profile = handles ? await handles.transaction.get(ref) : await ref.get()
  const locale = profile.get('interfaceLocale')
  return isInterfaceLocale(locale) ? locale : undefined
}

/** Only a current personal account can update its private locale; repeat writes are safe. */
export function writeFirestoreInterfaceLocale(uid: string, locale: InterfaceLocale) {
  const db = adminFirestore()
  const ref = db.collection('users').doc(uid)
  return runFirestoreTransaction(db, async (tx) => {
    const profile = await tx.get(ref)
    if (!profile.exists) return { status: 'not-found' } as const
    if (profile.get('interfaceLocale') !== locale) tx.update(ref, { interfaceLocale: locale })
    return { status: 'ok' } as const
  })
}

export function writeFirestoreProfileStatus(uid: string, command: ProfileStatusCommand) {
  const db = adminFirestore()
  const ref = db.collection('users').doc(uid)
  return runFirestoreTransaction(db, async (tx) => {
    const profile = await tx.get(ref)
    if (!profile.exists) return { status: 'not-found' } as const
    if (command.action === 'clear-status') {
      tx.update(ref, { profileStatus: FieldValue.delete() })
      return { status: 'ok' } as const
    }
    const { message, emoji, busy, organizationId, expiration } = command
    if (organizationId) {
      const organization = await firestoreOwnership(db).readEffective(organizationId, tx)
      if (organization?.kind !== 'Organization' || !organization.members.includes(uid))
        return { status: 'forbidden' } as const
    }
    const now = Date.now()
    const previous = activeProfileStatus(
      profile.get('profileStatus') as ProfileStatus | undefined,
      now,
    )
    if (expiration === 'keep' && !previous) return { status: 'conflict' } as const
    const expiresAt =
      expiration === 'never' || expiration === 'keep'
        ? expiration === 'keep'
          ? (previous?.expiresAt ?? null)
          : null
        : now + profileStatusDurations[expiration]
    tx.update(ref, {
      profileStatus: { message, emoji, busy, organizationId, expiresAt } satisfies ProfileStatus,
    })
    return { status: 'ok' } as const
  })
}

/** Stage Account removal with source-owned cleanup, sharing the same native transaction. */
export function stageFirestoreProfileRemoval(sources: ProfileRemovalSources, uid: string) {
  const {
    hasOwnedProjects,
    hasOwnedRepositories,
    prepareRepositoryAccountRemoval,
    prepareThreadRemoval,
  } = sources
  const firestore = adminFirestore()
  const reference = firestore.collection('users').doc(uid)
  return runFirestoreTransaction(firestore, (transaction) =>
    withFirestoreTransactionScope(firestore, transaction, async (scope) => {
      const profile = await transaction.get(reference)
      if (!profile.exists) return false
      const memberships = firestore.collection('accounts').where('members', 'array-contains', uid)
      if (
        !(await transaction.get(memberships.limit(1))).empty ||
        (await hasOwnedProjects(scope, uid)) ||
        (await hasOwnedRepositories(scope, uid))
      )
        return false
      const bindingId = profile.get('bindingId')
      const [incoming, outgoing, removeRepositoryReferences, removeThreads] = await Promise.all([
        transaction.get(firestore.collection('accountFollows').where('followed', '==', uid)),
        transaction.get(firestore.collection('accountFollows').where('follower', '==', uid)),
        prepareRepositoryAccountRemoval(scope, uid),
        prepareThreadRemoval(scope, uid),
      ])
      transaction.delete(reference)
      transaction.delete(firestore.collection('accountGistLibraries').doc(uid))
      if (typeof bindingId === 'string') deleteLineIdentity(firestore, transaction, bindingId)
      for (const edge of [...incoming.docs, ...outgoing.docs]) transaction.delete(edge.ref)
      removeRepositoryReferences.apply()
      removeThreads()
      identityDeletions(firestore).enqueue(transaction, uid)
      return true
    }),
  )
}
