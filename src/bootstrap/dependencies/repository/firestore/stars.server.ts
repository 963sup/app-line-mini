import { createHash } from 'node:crypto'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { firestoreRepositories } from './repository.server.ts'
import type { StarReader } from '../../../../contexts/repository/contracts/persistence.ts'
import type { SetStar } from '../../../../contexts/repository/contracts/persistence.ts'

function repositoryStars(db: Firestore) {
  return db.collection('repositoryStars')
}

function starReference(db: Firestore, subject: string, repositoryId: string) {
  return repositoryStars(db).doc(
    createHash('sha256')
      .update(JSON.stringify([subject, repositoryId]))
      .digest('hex'),
  )
}

export function popularRepositories(db: Firestore, subject: string, ownerId: string) {
  return db.runTransaction(
    async (transaction) => {
      const visible = await firestoreRepositories(db).listVisibleInTransaction(
        transaction,
        ownerId,
        subject,
      )
      const ranked = await Promise.all(
        visible.map(async (repo) => ({
          id: repo.id,
          name: repo.name,
          count: repo.summaryOnly
            ? null
            : (
                await transaction.get(
                  repositoryStars(db).where('repositoryId', '==', repo.id).count(),
                )
              ).data().count,
        })),
      )
      return ranked
        .sort(
          (a, b) =>
            (b.count ?? 0) - (a.count ?? 0) ||
            a.name.localeCompare(b.name) ||
            a.id.localeCompare(b.id),
        )
        .slice(0, 6)
    },
    { readOnly: true },
  )
}

export function repositoryRows(db: Firestore, subject: string, ownerId: string) {
  const dayMs = 86_400_000
  const until = (Math.floor(Date.now() / dayMs) + 1) * dayMs
  const from = until - 30 * dayMs
  return db.runTransaction(
    async (tx) => {
      const visible = await firestoreRepositories(db).listVisibleInTransaction(
        tx,
        ownerId,
        subject,
        undefined,
        'activity',
      )
      const ids = visible.filter((repo) => !repo.summaryOnly).map((repo) => repo.id)
      const days = new Map<string, number[]>()
      const starred = new Set<string>()
      for (let offset = 0; offset < ids.length; offset += 30) {
        const batch = ids.slice(offset, offset + 30)
        const [issues, edges] = await Promise.all([
          tx.get(
            db
              .collection('issues')
              .where('repositoryId', 'in', batch)
              .where('createdAt', '>=', from)
              .where('createdAt', '<', until)
              .select('repositoryId', 'createdAt'),
          ),
          tx.getAll(...batch.map((id) => starReference(db, subject, id)), {
            fieldMask: ['repositoryId'],
          }),
        ])
        for (const issue of issues.docs) {
          const id = String(issue.get('repositoryId'))
          const counts = days.get(id) ?? Array<number>(30).fill(0)
          counts[Math.floor((issue.get('createdAt') - from) / dayMs)]++
          days.set(id, counts)
        }
        for (const edge of edges) if (edge.exists) starred.add(String(edge.get('repositoryId')))
      }
      return visible
        .map((repo) => ({
          ...repo,
          activity: repo.summaryOnly
            ? null
            : {
                days: days.get(repo.id) ?? Array<number>(30).fill(0),
                starred: starred.has(repo.id),
              },
        }))
        .sort((a, b) => (b.modifiedAt ?? 0) - (a.modifiedAt ?? 0) || a.name.localeCompare(b.name))
    },
    { readOnly: true },
  )
}

export async function prepareStarRemoval(db: Firestore, transaction: Transaction, subject: string) {
  const result = await transaction.get(repositoryStars(db).where('subject', '==', subject))
  return () => {
    transaction.delete(db.collection('repositoryStarLists').doc(subject))
    for (const star of result.docs) transaction.delete(star.ref)
  }
}

export function firestoreStars(db: Firestore, subject: string, profileId = subject) {
  const stars = repositoryStars(db)
  const repositories = firestoreRepositories(db)
  const reader: StarReader = {
    list: () =>
      db.runTransaction(
        async (transaction) => {
          const existing = await transaction.get(stars.where('subject', '==', profileId))
          const results = []
          for (const edge of existing.docs) {
            const id = String(edge.get('repositoryId'))
            const row = await repositories.readable(id, subject, transaction)
            if (row) {
              const count = await transaction.get(stars.where('repositoryId', '==', id).count())
              const files = await transaction.get(
                db.collection('files').where('repositoryId', '==', id).select('id'),
              )
              const revisions = files.docs.map((file) =>
                db.collection('fileRevisions').doc(file.get('id')),
              )
              const extensions: Record<string, string> = {
                ts: 'TypeScript',
                tsx: 'TypeScript',
                js: 'JavaScript',
                jsx: 'JavaScript',
                py: 'Python',
                rs: 'Rust',
                go: 'Go',
                java: 'Java',
                css: 'CSS',
                html: 'HTML',
                rb: 'Ruby',
                kt: 'Kotlin',
                swift: 'Swift',
                c: 'C',
                cpp: 'C++',
                cs: 'C#',
                php: 'PHP',
                sh: 'Shell',
              }
              const languages = new Set<string>()
              for (let offset = 0; offset < revisions.length; offset += 100) {
                const docs = await transaction.getAll(...revisions.slice(offset, offset + 100), {
                  fieldMask: ['file.name'],
                })
                for (const doc of docs) {
                  const filename = doc.get('file.name')
                  const extension =
                    typeof filename === 'string'
                      ? /[.]([a-z0-9]+)$/i.exec(filename)?.[1]?.toLowerCase()
                      : undefined
                  if (extension && Object.hasOwn(extensions, extension))
                    languages.add(extensions[extension])
                }
              }
              const modifiedAt = (
                await transaction.get(db.collection('repositories').doc(id))
              ).updateTime?.toMillis()
              results.push({
                ...(row.description && { description: row.description }),
                modifiedAt,
                languages: [...languages].sort(),
                viewerStarred:
                  profileId === subject ||
                  (await transaction.get(starReference(db, subject, id))).exists,
                id,
                ownerId: row.ownerId,
                name: row.name,
                archived: !!row.archived,
                starredAt: edge.createTime.toMillis(),
                count: count.data().count,
                lists: profileId === subject ? ((edge.get('lists') ?? []) as string[]) : [],
              })
            }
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
      const ref = starReference(db, subject, repositoryId)
      if (starred) {
        if (!(await transaction.get(ref)).exists) transaction.create(ref, { repositoryId, subject })
      } else transaction.delete(ref)
      return true
    })
  const catalog = db.collection('repositoryStarLists').doc(subject)
  async function lists(): Promise<string[]> {
    return (await catalog.get()).get('names') ?? []
  }
  async function updateList(name: string, repositoryId?: string, included = true) {
    return db.runTransaction(async (transaction) => {
      const names: string[] = (await transaction.get(catalog)).get('names') ?? []
      if (!repositoryId) {
        if (!names.includes(name)) transaction.set(catalog, { names: [...names, name] })
        return true
      }
      if (
        !names.includes(name) ||
        !(await repositories.readable(repositoryId, subject, transaction))
      )
        return false
      const ref = starReference(db, subject, repositoryId)
      const edge = await transaction.get(ref)
      if (!edge.exists) return false
      const memberships = new Set<string>(edge.get('lists') ?? [])
      if (included) memberships.add(name)
      else memberships.delete(name)
      transaction.update(ref, { lists: [...memberships] })
      return true
    })
  }
  return { reader, set, lists, updateList }
}
