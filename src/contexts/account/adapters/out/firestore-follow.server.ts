import { createHash } from 'node:crypto'
import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore'
import type { ProfileRead } from '../../application/ports/out/read-public-profile.ts'
import type { SetFollow } from '../../application/ports/out/set-follow.ts'

function validUid(uid: string) {
  return uid.length > 0 && uid.length <= 128 && !uid.includes('/') && uid !== '.' && uid !== '..'
}

function followId(follower: string, followed: string) {
  return createHash('sha256')
    .update(JSON.stringify([follower, followed]))
    .digest('hex')
}

export function setFirestoreFollow(db: Firestore, subject: string): SetFollow {
  return async (id, following) => {
    if (!validUid(subject) || !validUid(id) || subject === id) return false
    const users = db.collection('users')
    const reference = db.collection('accountFollows').doc(followId(subject, id))
    return db.runTransaction(async (transaction) => {
      const [viewer, profile] = await transaction.getAll(users.doc(subject), users.doc(id))
      if (!viewer.exists || !profile.exists) return false
      if (following) transaction.set(reference, { follower: subject, followed: id })
      else transaction.delete(reference)
      return true
    })
  }
}

export async function searchPublicProfiles(db: Firestore, subject: string, term: string) {
  const users = db.collection('users')
  if (!validUid(subject) || !(await users.doc(subject).get()).exists) return []
  const needle = term.trim().toLowerCase()
  const hits: { id: string; displayName: string }[] = []
  if (!needle) return hits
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

export function readFirestoreProfile(db: Firestore, subject: string): ProfileRead {
  return async (id, tab) => {
    if (!validUid(subject) || !validUid(id)) return undefined
    const users = db.collection('users')
    const follows = db.collection('accountFollows')
    return db.runTransaction(
      async (transaction) => {
        const [viewer, profile, relationship] = await transaction.getAll(
          users.doc(subject),
          users.doc(id),
          follows.doc(followId(subject, id)),
        )
        const displayName = profile.get('displayName')
        if (!viewer.exists || typeof displayName !== 'string') return undefined
        const people = []
        if (tab) {
          const from = tab === 'followers' ? 'followed' : 'follower'
          const to = tab === 'followers' ? 'follower' : 'followed'
          const edges = await transaction.get(follows.where(from, '==', id))
          const targets = edges.docs.map((edge) => users.doc(edge.get(to)))
          const snapshots = targets.length ? await transaction.getAll(...targets) : []
          for (const snapshot of snapshots) {
            const name = snapshot.get('displayName')
            if (typeof name === 'string') people.push({ id: snapshot.id, displayName: name })
          }
          people.sort(
            (a, b) => a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id),
          )
        }
        return { profile: { id, displayName }, following: relationship.exists, people }
      },
      { readOnly: true },
    )
  }
}
