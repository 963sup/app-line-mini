import { createHash } from 'node:crypto'
import type { Firestore } from 'firebase-admin/firestore'
import { firestoreRepositories } from './firestore-repository.server.ts'
import type { StarReader } from '../../application/ports/out/read-stars.ts'
import type { SetStar } from '../../application/ports/out/set-star.ts'

export function firestoreStars(db: Firestore, subject: string) {
  const stars = db.collection('repositoryStars')
  const repositories = firestoreRepositories(db)
  const reference = (repositoryId: string) =>
    stars.doc(
      createHash('sha256')
        .update(JSON.stringify([subject, repositoryId]))
        .digest('hex'),
    )
  const reader: StarReader = {
    list: () =>
      db.runTransaction(
        async (transaction) => {
          const existing = await transaction.get(stars.where('subject', '==', subject))
          const results = []
          for (const edge of existing.docs) {
            const id = String(edge.get('repositoryId'))
            const row = await repositories.readable(id, subject, transaction)
            if (row) results.push({ id, ownerId: row.ownerId, name: row.name })
          }
          return results.sort(
            (a, b) =>
              a.name.toLowerCase().localeCompare(b.name.toLowerCase()) || a.id.localeCompare(b.id),
          )
        },
        { readOnly: true },
      ),
    summary: (repositoryId) =>
      db.runTransaction(
        async (transaction) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return undefined
          const entries = await transaction.get(stars.where('repositoryId', '==', repositoryId))
          return {
            starred: entries.docs.some((row) => row.get('subject') === subject),
            count: entries.size,
          }
        },
        { readOnly: true },
      ),
  }
  const set: SetStar = (repositoryId, starred) =>
    db.runTransaction(async (transaction) => {
      if (!(await repositories.readable(repositoryId, subject, transaction))) return false
      const ref = reference(repositoryId)
      if (starred) transaction.set(ref, { repositoryId, subject })
      else transaction.delete(ref)
      return true
    })
  return { reader, set }
}
