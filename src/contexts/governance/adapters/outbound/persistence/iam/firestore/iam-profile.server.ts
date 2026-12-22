import { isInterfaceLocale } from '../../../../../../platform/contracts/preference-public.api.ts'
import type { InterfaceLocale } from '../../../../../../platform/contracts/preference-public.api.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { FieldValue } from 'firebase-admin/firestore'
import { decideProfileStatus } from '../../../../../../engagement/contracts/social-persistence.api.ts'
import type {
  ProfileStatus,
  ProfileStatusCommand,
} from '../../../../../../engagement/contracts/social-persistence.api.ts'
import { deleteLineIdentity } from './iam-line-identity.server.ts'
import { adminFirestore } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { enqueueIdentityDeletion } from './iam-identity-deletions.server.ts'

export async function renameFirestoreProfile(
  uid: string,
  displayName: string,
  bio?: string,
  details?: {
    publicEmail?: string | null
    blog?: string | null
    twitterUsername?: string | null
    hireable?: boolean | null
    company?: string
    location?: string
    avatarUrl?: string
  },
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

/** Project the current account from one authoritative snapshot, including its private locale. */
export async function readIdentityProfile(uid: string, scope?: TransactionScope) {
  const handles = scope ? firestoreTransaction(scope) : undefined
  const ref = (handles?.db ?? adminFirestore()).collection('users').doc(uid)
  const profile = handles ? await handles.transaction.get(ref) : await ref.get()
  const displayName = profile.get('displayName')
  const locale = profile.get('interfaceLocale')
  return {
    exists: profile.exists,
    ...(isInterfaceLocale(locale) ? { interfaceLocale: locale } : {}),
    displayName: typeof displayName === 'string' ? displayName : undefined,
  }
}

export async function readFirestoreInterfaceLocale(uid: string, scope?: TransactionScope) {
  return (await readIdentityProfile(uid, scope)).interfaceLocale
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

export function writeFirestoreProfileStatus(
  readOrganization: (
    scope: TransactionScope,
    id: string,
  ) => Promise<Parameters<typeof decideProfileStatus>[3]>,
  uid: string,
  command: ProfileStatusCommand,
) {
  const db = adminFirestore()
  const ref = db.collection('users').doc(uid)
  return runFirestoreTransaction(db, async (tx, scope) => {
    const profile = await tx.get(ref)
    if (!profile.exists) return { status: 'not-found' } as const
    if (command.action === 'clear-status') {
      tx.update(ref, { profileStatus: FieldValue.delete() })
      return { status: 'ok' } as const
    }
    const organization = command.organizationId
      ? await readOrganization(scope, command.organizationId)
      : undefined
    const decision = decideProfileStatus(
      uid,
      command,
      profile.get('profileStatus') as ProfileStatus | undefined,
      organization,
      Date.now(),
    )
    if (decision.status !== 'ok') return decision
    tx.update(ref, { profileStatus: decision.value })
    return { status: 'ok' } as const
  })
}

/** Prepare source-owned deletion without staging any writes before cross-context checks finish. */
export function profileRemovalStore(
  scope: TransactionScope,
  uid: string,
  prepareChatRemoval: (scope: TransactionScope, uid: string) => Promise<() => void>,
  removeGistLibrary: (scope: TransactionScope, uid: string) => void,
  prepareFollowRemoval: (scope: TransactionScope, uid: string) => Promise<() => void>,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const reference = db.collection('users').doc(uid)
  return {
    async profile() {
      const profile = await transaction.get(reference)
      if (!profile.exists) return
      const bindingId: unknown = profile.get('bindingId')
      return { bindingId: typeof bindingId === 'string' ? bindingId : undefined }
    },
    async hasMembership() {
      const memberships = db.collection('accounts').where('members', 'array-contains', uid)
      return !(await transaction.get(memberships.limit(1))).empty
    },
    async prepareRemoval(bindingId?: string) {
      const removeChat = await prepareChatRemoval(scope, uid)
      const removeFollows = await prepareFollowRemoval(scope, uid)
      return () => {
        const { transaction: tx } = firestoreTransaction(scope)
        tx.delete(reference)
        removeChat()
        removeGistLibrary(scope, uid)
        if (bindingId !== undefined) deleteLineIdentity(db, tx, bindingId)
        removeFollows()
      }
    },
    enqueueDeletion: () => enqueueIdentityDeletion(scope, uid),
  }
}
