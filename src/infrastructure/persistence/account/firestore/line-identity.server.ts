import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import { firestoreUsernames } from './username.server.ts'

import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import {
  isInterfaceLocale,
  resolveLineBinding,
} from '../../../../contexts/account/contracts/persistence.ts'
import type {
  RegistrationStep,
  RegistrationStore,
} from '../../../../contexts/account/contracts/persistence.ts'
import { lineEntries } from '../../../../environments/line.ts'
import type { DocumentReference, Firestore, Transaction } from 'firebase-admin/firestore'
import { randomUUID } from 'node:crypto'
import { adminFirestore } from '../../../integrations/firebase-admin/firestore/firestore.server.ts'
import { ensureFirebaseUser } from '../../../integrations/firebase-admin/auth/identity.server.ts'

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

/** 僅接受已驗證的 LINE 身分；推薦歸屬與首次建帳同時提交，重送沿用原歸屬。 */
export async function registerVerifiedLineIdentity(
  channelId: string,
  subject: string,
  displayName = 'LINE 使用者',
  referredBy?: string,
) {
  const db = adminFirestore()
  const bindingId = lineBindingId(channelId, subject)
  const binding = db.collection('lineIdentities').doc(bindingId)
  const candidate = 'line-' + randomUUID()
  const uid = await runFirestoreTransaction(db, async (transaction) => {
    const identity = await readBinding(transaction, binding, channelId, subject)
    if (identity.state === 'conflict') throw Error('LINE 身分綁定衝突，需核實既有帳戶')
    if (identity.state === 'registered') return identity.uid
    const referrer = referredBy
      ? await transaction.get(db.collection('users').doc(referredBy))
      : undefined
    transaction.create(binding, { uid: candidate })
    transaction.create(db.collection('users').doc(candidate), {
      type: 'user',
      displayName,
      bindingId,
      ...(referrer?.get('type') === 'user' ? { referredBy: referrer.id } : {}),
      createdAt: new Date(),
    })
    return candidate
  })
  await ensureFirebaseUser(uid)
  return uid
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
        !['name', 'username', 'closed', 'created'].includes(data.stage) ||
        (data.stage === 'username' && typeof data.displayName !== 'string')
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

type PrivateDestination = { to: string; destination: string; observedAt: number; enabled: boolean }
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
  if (resolved.state !== 'registered' || resolved.uid !== uid) return
  return { ref, preference, user }
}

/** Only a verified private webhook can establish or revoke the destination. */
export async function recordPrivateLinePreference(
  scope: TransactionScope,
  uid: string,
  input: PrivateDestination,
) {
  if (
    !lineUser.test(input.to) ||
    !lineUser.test(input.destination) ||
    !Number.isSafeInteger(input.observedAt) ||
    input.observedAt < 0
  )
    return false
  const binding = await privateBinding(scope, uid, input.to)
  if (!binding) return false
  const prior = binding.preference
  if (prior && prior.observedAt >= input.observedAt)
    return (
      prior.observedAt === input.observedAt &&
      prior.destination === input.destination &&
      prior.to === input.to &&
      prior.enabled === input.enabled
    )
  firestoreTransaction(scope).transaction.update(binding.ref, { privatePush: input })
  return true
}

export async function readPrivateLineDestination(scope: TransactionScope, uid: string) {
  const result = await privateBinding(scope, uid)
  const preference = result?.preference
  if (
    !preference ||
    preference.enabled !== true ||
    !lineUser.test(preference.destination) ||
    !Number.isSafeInteger(preference.observedAt) ||
    preference.observedAt < 0
  )
    return
  return preference
}
