import { getAuth } from 'firebase-admin/auth'
import {
  identityApp,
  identityFirestore,
} from '../../../../integrations/firebase/admin/identity.server.ts'

export async function renameFirestoreProfile(uid: string, displayName: string) {
  const firestore = identityFirestore()
  const reference = firestore.collection('users').doc(uid)
  return firestore.runTransaction(async (transaction) => {
    if (!(await transaction.get(reference)).exists) return false
    transaction.update(reference, { displayName })
    return true
  })
}

export async function removeFirestoreProfile(uid: string) {
  const firestore = identityFirestore()
  const reference = firestore.collection('users').doc(uid)
  const removed = await firestore.runTransaction(async (transaction) => {
    const profile = await transaction.get(reference)
    if (!profile.exists) return false
    const prerequisites = [
      firestore.collection('accounts').where('members', 'array-contains', uid),
      firestore.collection('projects').where('ownerId', '==', uid),
      firestore.collection('repositories').where('ownerId', '==', uid),
    ]
    for (const query of prerequisites)
      if (!(await transaction.get(query.limit(1))).empty) return false
    const bindingId = profile.get('bindingId')
    const assignments = firestore.collection('issueAssignments')
    const [incoming, outgoing, stars, notices, issues] = await Promise.all([
      transaction.get(firestore.collection('accountFollows').where('followed', '==', uid)),
      transaction.get(firestore.collection('accountFollows').where('follower', '==', uid)),
      transaction.get(firestore.collection('repositoryStars').where('subject', '==', uid)),
      transaction.get(assignments.where('recipientId', '==', uid)),
      transaction.get(firestore.collection('issues').where('assigneeId', '==', uid)),
    ])
    transaction.delete(reference)
    if (typeof bindingId === 'string')
      transaction.delete(firestore.collection('lineIdentities').doc(bindingId))
    for (const edge of [...incoming.docs, ...outgoing.docs, ...stars.docs])
      transaction.delete(edge.ref)
    for (const entry of notices.docs) {
      transaction.delete(entry.ref)
      transaction.delete(firestore.collection('notificationStates').doc(entry.id))
    }
    for (const issue of issues.docs)
      transaction.update(issue.ref, { assigneeId: null, version: Number(issue.get('version')) + 1 })
    return true
  })
  if (!removed) return false
  try {
    await getAuth(identityApp()).deleteUser(uid)
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error
  }
  return true
}
