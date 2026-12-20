import type { ChatLinkStore } from '../../../../../../communication/contracts/channel-persistence.api.ts'
import { readSnapshots } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { firestoreUsernames } from '../../organization/firestore/organization-username.server.ts'

import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { isInterfaceLocale } from '../../../../../../platform/contracts/preference-public.api.ts'
import {
  privatePreferenceChange,
  selectedActivityDestination,
} from '../../../../../../communication/contracts/notification-persistence.api.ts'
import type { PrivateDestination } from '../../../../../../communication/contracts/notification-persistence.api.ts'
import {
  ownsLineBinding,
  resolveLineBinding,
} from '../../../../../contracts/iam-persistence.api.ts'
import type {
  RegistrationStep,
  RegistrationStore,
} from '../../../../../contracts/iam-persistence.api.ts'
import { lineEntries } from '../../../../../../../environments/environment-line.config.ts'
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore'
import { adminFirestore } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'

type ChatLinks = (scope: TransactionScope) => Pick<ChatLinkStore, 'account'>

export async function readIdentityProfile(uid: string) {
  const profile = await adminFirestore().collection('users').doc(uid).get()
  const displayName = profile.get('displayName')
  const locale = profile.get('interfaceLocale')
  return {
    exists: profile.exists,
    ...(isInterfaceLocale(locale) ? { interfaceLocale: locale } : {}),
    displayName: typeof displayName === 'string' ? displayName : undefined,
  }
}

function lineBindingId(channelId: string, subject: string) {
  if (!channelId || !/^U[0-9a-f]{32}$/i.test(subject)) throw new Error('無效的 LINE 身分')
  return stableTupleKey([channelId, subject])
}

export function deleteLineIdentity(db: Firestore, transaction: Transaction, bindingId: string) {
  transaction.delete(db.collection('lineIdentities').doc(bindingId))
}

/** 同一 Provider 的新入口沿用原 Login 綁定。遇到不同 UID 只回報衝突，不重寫任何所有權。 */
async function readBinding(
  reader: Firestore | Transaction,
  canonical: DocumentReference,
  channelId: string,
  subject: string,
) {
  const refs: [DocumentReference, ...Array<DocumentReference>] = [canonical]
  if (channelId === lineEntries.full.channelId)
    refs.push(canonical.parent.doc(lineBindingId(lineEntries.miniApp.channelId, subject)))
  const snapshots = await readSnapshots(reader, refs)
  const primary = snapshots[0],
    alternate = snapshots.at(1)
  return resolveLineBinding(
    primary.get('uid'),
    alternate?.exists ? { uid: alternate.get('uid') } : undefined,
  )
}

/** 讀取同一快照內的主綁定與替代入口，交給 Account 用例判定登入資格。 */
export async function readRegisteredLineBinding(channelId: string, subject: string) {
  const db = adminFirestore()
  const binding = db.collection('lineIdentities').doc(lineBindingId(channelId, subject))
  return readBinding(db, binding, channelId, subject)
}

/** Validate the channel key before opening the transaction. The caller supplies a fresh scope for each retry. */
export function lineEnrollment(channelId: string, subject: string) {
  const bindingId = lineBindingId(channelId, subject)
  return (scope: TransactionScope) => {
    const { db, transaction } = firestoreTransaction(scope)
    const binding = db.collection('lineIdentities').doc(bindingId)
    const users = db.collection('users')
    return {
      identity: () => readBinding(transaction, binding, channelId, subject),
      async referrer(id: string) {
        const snapshot = await transaction.get(users.doc(id))
        return { id: snapshot.id, type: snapshot.get('type') as unknown }
      },
      create(uid: string, displayName: string, referredBy?: string) {
        transaction.create(binding, { uid })
        transaction.create(users.doc(uid), {
          type: 'user',
          displayName,
          bindingId,
          ...(referredBy !== undefined ? { referredBy } : {}),
          createdAt: new Date(),
        })
      },
    }
  }
}

export function lineRegistrationStore(
  scope: TransactionScope,
  channelId: string,
  destination: string,
  subject: string,
): RegistrationStore {
  const { db, transaction } = firestoreTransaction(scope)
  const bindingId = lineBindingId(channelId, subject)
  const binding = db.collection('lineIdentities').doc(bindingId)
  const draft = db
    .collection('accountLineRegistrations')
    .doc(stableTupleKey([destination, bindingId]))
  return {
    async step() {
      const data = (await transaction.get(draft)).data()
      if (!data) return
      if (
        !Number.isSafeInteger(data.timestamp) ||
        !Number.isSafeInteger(data.expires) ||
        typeof data.eventId !== 'string' ||
        !['name', 'username', 'confirm', 'closed', 'created'].includes(data.stage) ||
        (data.stage === 'confirm' &&
          (typeof data.displayName !== 'string' ||
            typeof data.username !== 'string' ||
            !/^member-[0-9a-f]{12}$/.test(data.username))) ||
        (data.stage === 'username' && typeof data.displayName !== 'string') ||
        (data.stage === 'created' && typeof data.uid !== 'string')
      )
        throw Error('Invalid registration state')
      return data as RegistrationStep
    },
    save(step) {
      transaction.set(draft, { ...step, expiresAt: new Date(step.expires) })
    },
    identity: () => readBinding(transaction, binding, channelId, subject),
    names: firestoreUsernames(scope),
    create(uid, displayName, name) {
      transaction.create(binding, { uid })
      transaction.create(db.collection('users').doc(uid), {
        type: 'user',
        displayName,
        bindingId,
        username: { name, version: 1 },
        createdAt: new Date(),
      })
    },
  }
}

const lineUser = /^U[0-9a-f]{32}$/i

async function privateBinding(scope: TransactionScope, uid: string, to?: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const profile = await transaction.get(db.collection('users').doc(uid))
  const id: unknown = profile.get('bindingId')
  if (!profile.exists || typeof id !== 'string' || !/^[a-f0-9]{64}$/.test(id)) return
  const ref = db.collection('lineIdentities').doc(id)
  const binding = await transaction.get(ref)
  if (!binding.exists || binding.get('uid') !== uid) return
  const preference = binding.get('privatePush') as PrivateDestination | undefined
  const user = to ?? preference?.to
  if (typeof user !== 'string' || !lineUser.test(user)) return
  const canonical = db
    .collection('lineIdentities')
    .doc(lineBindingId(lineEntries.full.channelId, user))
  if (id !== canonical.id && id !== lineBindingId(lineEntries.miniApp.channelId, user)) return
  const resolved = await readBinding(transaction, canonical, lineEntries.full.channelId, user)
  if (!ownsLineBinding(uid, binding.get('uid'), resolved)) return
  return { ref, preference, user }
}

/** Only a verified private webhook can establish or revoke the destination. */
export async function recordPrivateLinePreference(
  chatLinks: ChatLinks,
  scope: TransactionScope,
  uid: string,
  input: PrivateDestination,
) {
  if (!lineUser.test(input.to) || !lineUser.test(input.destination)) return false
  const binding = await privateBinding(scope, uid, input.to)
  if (!binding) return false
  const link = input.channel === 'telegram' ? await chatLinks(scope).account(uid) : undefined
  const decision = privatePreferenceChange(
    binding.preference,
    input,
    link?.state === 'linked' ? link : undefined,
  )
  if (typeof decision === 'string') return decision === 'replay'
  firestoreTransaction(scope).transaction.update(binding.ref, { privatePush: decision.record })
  return true
}

export async function readActivityDestination(
  chatLinks: ChatLinks,
  scope: TransactionScope,
  uid: string,
) {
  const result = await privateBinding(scope, uid)
  const preference = result?.preference
  if (!preference || !lineUser.test(preference.destination)) return
  const link = preference.channel === 'telegram' ? await chatLinks(scope).account(uid) : undefined
  return selectedActivityDestination(preference, link?.state === 'linked' ? link : undefined)
}

export async function readPrivateLineDestination(
  chatLinks: ChatLinks,
  scope: TransactionScope,
  uid: string,
) {
  const selected = await readActivityDestination(chatLinks, scope, uid)
  if (selected?.channel === 'line')
    return {
      to: selected.to,
      destination: selected.destination,
      observedAt: selected.observedAt,
      enabled: selected.enabled,
    }
}
