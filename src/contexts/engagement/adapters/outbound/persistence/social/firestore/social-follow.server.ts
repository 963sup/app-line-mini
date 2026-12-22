import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { readSnapshots } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import {
  activeProfileStatus,
  canFollowProfile,
  visibleProfileStatus,
} from '../../../../../contracts/social-persistence.api.ts'
import type {
  ProfileRead,
  ProfileStatus,
  SetFollow,
} from '../../../../../contracts/social-persistence.api.ts'
import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore'

function publicDetails(doc: { get: (field: string) => unknown }) {
  const fields: {
    publicEmail?: string
    blog?: string
    twitterUsername?: string
    bio?: string
    company?: string
    location?: string
    avatarUrl?: string
  } = {}
  for (const key of [
    'publicEmail',
    'blog',
    'twitterUsername',
    'bio',
    'company',
    'location',
    'avatarUrl',
  ] as const) {
    const value = doc.get(key)
    if (typeof value === 'string' && value) fields[key] = value
  }
  const hireable = doc.get('hireable')
  return { ...fields, ...(typeof hireable === 'boolean' && { hireable }) }
}

function isValidProfileUid(uid: string) {
  return uid.length > 0 && uid.length <= 128 && !uid.includes('/') && uid !== '.' && uid !== '..'
}

function followId(follower: string, followed: string) {
  return stableTupleKey([follower, followed])
}

export async function publicFollowCounts(db: Firestore, id: string) {
  const edges = db.collection('accountFollows')
  const [followers, following] = await Promise.all([
    edges.where('followed', '==', id).count().get(),
    edges.where('follower', '==', id).count().get(),
  ])
  return { followers: followers.data().count, following: following.data().count }
}
export function setFirestoreFollow(db: Firestore, subject: string): SetFollow {
  return async (id, following) => {
    if (!isValidProfileUid(subject) || !isValidProfileUid(id) || !canFollowProfile(subject, id))
      return false
    const users = db.collection('users')
    const reference = db.collection('accountFollows').doc(followId(subject, id))
    return runFirestoreTransaction(db, async (transaction) => {
      const [viewer, profile] = await readSnapshots(transaction, [
        users.doc(subject),
        users.doc(id),
      ])
      if (!viewer.exists || !profile.exists) return false
      if (following) transaction.set(reference, { follower: subject, followed: id })
      else transaction.delete(reference)
      return true
    })
  }
}

/** Prepare both directions of the account's Follow relationships before the joint deletion. */
export async function prepareFollowRemoval(scope: TransactionScope, uid: string) {
  const { db, transaction } = firestoreTransaction(scope)
  const follows = db.collection('accountFollows')
  const [incoming, outgoing] = await Promise.all([
    transaction.get(follows.where('followed', '==', uid)),
    transaction.get(follows.where('follower', '==', uid)),
  ])
  return () => {
    for (const edge of [...incoming.docs, ...outgoing.docs]) transaction.delete(edge.ref)
  }
}

export async function searchPublicProfiles(
  db: Firestore,
  subject: string,
  term: string,
  picker = false,
) {
  const users = db.collection('users')
  if (!isValidProfileUid(subject) || !(await users.doc(subject).get()).exists) return []
  const needle = term.trim().toLowerCase()
  const hits: Array<{ id: string; displayName: string }> = []
  if (!needle) return hits
  // Selection must stay bounded per keystroke and distinguish duplicate display names.
  if (picker) {
    const prefix = needle.replace(/^@/, '')
    if (!prefix) return hits
    const lookup = (field: string, value: string) =>
      users
        .orderBy(field)
        .startAt(value)
        .endAt(value + '\uf8ff')
        .select('displayName', 'username.name')
        .limit(12)
        .get()
    const pages = await Promise.all([
      lookup('username.name', prefix),
      ...Array.from(
        new Set([term.trim(), needle, needle.charAt(0).toUpperCase() + needle.slice(1)]),
        (value) => lookup('displayName', value),
      ),
    ])
    const seen = new Set<string>()
    for (const page of pages)
      for (const doc of page.docs) {
        if (seen.has(doc.id)) continue
        const name = doc.get('displayName'),
          handle = doc.get('username.name')
        if (typeof name !== 'string') continue
        seen.add(doc.id)
        hits.push({
          id: doc.id,
          displayName:
            name + ' · ' + (typeof handle === 'string' ? '@' + handle : doc.id.slice(-8)),
        })
      }
    return hits
  }
  const profiles = users.orderBy('displayName').select('displayName').limit(100)
  let cursor: QueryDocumentSnapshot | undefined
  do {
    const page = await (cursor ? profiles.startAfter(cursor) : profiles).get()
    for (const profile of page.docs) {
      const displayName = profile.get('displayName')
      if (typeof displayName === 'string' && displayName.toLowerCase().includes(needle))
        hits.push({ id: profile.id, displayName })
      if (hits.length === 50) return hits
    }
    cursor = page.size === 100 ? page.docs.at(-1) : undefined
  } while (cursor)
  return hits
}

export async function readPublicProfileLabels(scope: TransactionScope, ids: ReadonlyArray<string>) {
  const { db, transaction } = firestoreTransaction(scope)
  const users = db.collection('users')
  const refs = ids.filter(isValidProfileUid).map((id) => users.doc(id))
  if (!refs.length) return new Map<string, { displayName?: string; avatarUrl?: string }>()
  const profiles = await transaction.getAll(...refs, { fieldMask: ['displayName', 'avatarUrl'] })
  return new Map(
    profiles.map((profile) => {
      const displayName = profile.get('displayName')
      const avatarUrl = profile.get('avatarUrl')
      return [
        profile.id,
        {
          ...(typeof displayName === 'string' && displayName && { displayName }),
          ...(typeof avatarUrl === 'string' && avatarUrl && { avatarUrl }),
        },
      ] as const
    }),
  )
}

export function readFirestoreProfile(
  db: Firestore,
  subject: string,
  readOrganization: (
    scope: TransactionScope,
    id: string,
  ) => Promise<{ members: ReadonlyArray<string> } | undefined>,
): ProfileRead {
  return async (id, tab) => {
    if (!isValidProfileUid(subject) || !isValidProfileUid(id)) return undefined
    const users = db.collection('users')
    const follows = db.collection('accountFollows')
    return runFirestoreTransaction(
      db,
      async (transaction, scope) => {
        const [viewer, profile, relationship] = await readSnapshots(transaction, [
          users.doc(subject),
          users.doc(id),
          follows.doc(followId(subject, id)),
        ])
        const displayName = profile.get('displayName')
        if (!viewer.exists || typeof displayName !== 'string') return undefined
        const [followingTotal, followersTotal] = await Promise.all([
          transaction.get(follows.where('follower', '==', id).count()),
          transaction.get(follows.where('followed', '==', id).count()),
        ])
        const people = []
        if (tab) {
          const from = tab === 'followers' ? 'followed' : 'follower'
          const to = tab === 'followers' ? 'follower' : 'followed'
          const edges = await transaction.get(follows.where(from, '==', id))
          const targets = edges.docs.map((edge) => users.doc(edge.get(to)))
          const snapshots = targets.length ? await transaction.getAll(...targets) : []
          const viewerEdges =
            targets.length && !(subject === id && tab === 'following')
              ? await transaction.getAll(
                  ...targets.map((target) => follows.doc(followId(subject, target.id))),
                )
              : []
          for (const [index, snapshot] of snapshots.entries()) {
            const name = snapshot.get('displayName')
            if (typeof name === 'string')
              people.push({
                id: snapshot.id,
                displayName: name,
                ...publicDetails(snapshot),
                viewerFollows: viewerEdges[index]?.exists ?? true,
              })
          }
          people.sort(
            (a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id),
          )
        }
        const memberships = await transaction.get(
          db.collection('accounts').where('publicMembers', 'array-contains', id),
        )
        const organizations = memberships.docs
          .filter(
            (doc) =>
              doc.id.startsWith('organization:') &&
              doc.get('visible') === true &&
              Array.isArray(doc.get('members')) &&
              doc.get('members').includes(id),
          )
          .map((doc) => String(doc.get('name') || doc.id))
        const active = activeProfileStatus(
          profile.get('profileStatus') as ProfileStatus | undefined,
          Date.now(),
        )
        const organization =
          active?.organizationId && subject !== id
            ? await readOrganization(scope, active.organizationId)
            : undefined
        const status = visibleProfileStatus(active, id, subject, organization?.members)
        return {
          profile: {
            id,
            displayName,
            ...(organizations.length && { organizations }),
            ...publicDetails(profile),
            ...(status && { status }),
          },
          following: relationship.exists,
          ...(subject === id &&
            profile.updateTime && { updatedAt: profile.updateTime.toDate().toISOString() }),
          followingCount: followingTotal.data().count,
          followersCount: followersTotal.data().count,
          people,
        }
      },
      { readOnly: true },
    )
  }
}
