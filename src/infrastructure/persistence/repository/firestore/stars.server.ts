import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { RepositoryProvider } from './repository.server.ts'

import type { Firestore } from 'firebase-admin/firestore'
import type { SetStar, StarReader } from '../../../../contexts/repository/contracts/persistence.ts'

function repositoryStars(db: Firestore) {
  return db.collection('repositoryStars')
}

function starReference(db: Firestore, subject: string, repositoryId: string) {
  return repositoryStars(db).doc(stableTupleKey([subject, repositoryId]))
}

export function popularRepositories(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  ownerId: string,
) {
  return runFirestoreTransaction(
    db,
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

export function repositoryRows(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  ownerId: string,
) {
  const dayMs = 86_400_000
  const until = (Math.floor(Date.now() / dayMs) + 1) * dayMs
  const from = until - 30 * dayMs
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const visible = await firestoreRepositories(db).listVisibleInTransaction(
        tx,
        ownerId,
        subject,
        undefined,
        'activity',
      )
      const ids = visible.filter((repo) => !repo.summaryOnly).map((repo) => repo.id)
      const days = new Map<string, Array<number>>()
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
          const day = Math.floor((issue.get('createdAt') - from) / dayMs)
          counts[day] = (counts[day] ?? 0) + 1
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

export async function prepareStarRemoval(scope: TransactionScope, subject: string) {
  const { db, transaction: read } = firestoreTransaction(scope)
  const result = await read.get(repositoryStars(db).where('subject', '==', subject))
  return () => {
    const { transaction } = firestoreTransaction(scope)
    transaction.delete(db.collection('repositoryStarLists').doc(subject))
    for (const star of result.docs) transaction.delete(star.ref)
  }
}

export function firestoreStars(
  firestoreRepositories: RepositoryProvider,
  latestFilenames: (scope: TransactionScope, id: string) => Promise<Array<string>>,
  db: Firestore,
  subject: string,
  profileId = subject,
) {
  const stars = repositoryStars(db)
  const repositories = firestoreRepositories(db)
  const reader: StarReader = {
    list: () =>
      runFirestoreTransaction(
        db,
        async (transaction, scope) => {
          const existing = await transaction.get(stars.where('subject', '==', profileId))
          const results = []
          for (const edge of existing.docs) {
            const id = String(edge.get('repositoryId'))
            const row = await repositories.readable(id, subject, transaction)
            if (row) {
              const count = await transaction.get(stars.where('repositoryId', '==', id).count())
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
              for (const filename of await latestFilenames(scope, id)) {
                const extension = /[.]([a-z0-9]+)$/i.exec(filename)?.[1]?.toLowerCase()
                const language =
                  extension && Object.hasOwn(extensions, extension) && extensions[extension]
                if (language) languages.add(language)
              }
              const modifiedAt = (
                await transaction.get(db.collection('repositories').doc(id))
              ).updateTime?.toMillis()
              results.push({
                ...(row.description && { description: row.description }),
                ...(modifiedAt !== undefined && { modifiedAt }),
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
                lists: profileId === subject ? ((edge.get('lists') ?? []) as Array<string>) : [],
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
      runFirestoreTransaction(
        db,
        async (transaction) => {
          if (!(await repositories.readable(repositoryId, subject, transaction))) return undefined
          const [edge, count] = await Promise.all([
            transaction.get(starReference(db, subject, repositoryId)),
            transaction.get(stars.where('repositoryId', '==', repositoryId).count()),
          ])
          return { starred: edge.exists, count: count.data().count }
        },
        { readOnly: true },
      ),
  }
  const set: SetStar = (repositoryId, starred) =>
    runFirestoreTransaction(db, async (transaction) => {
      if (!(await repositories.readable(repositoryId, subject, transaction))) return false
      const ref = starReference(db, subject, repositoryId)
      if (starred) {
        if (!(await transaction.get(ref)).exists) transaction.create(ref, { repositoryId, subject })
      } else transaction.delete(ref)
      return true
    })
  const catalog = db.collection('repositoryStarLists').doc(subject)
  async function lists(): Promise<Array<string>> {
    return (await catalog.get()).get('names') ?? []
  }
  async function updateList(name: string, repositoryId?: string, included = true) {
    return runFirestoreTransaction(db, async (transaction) => {
      const names: Array<string> = (await transaction.get(catalog)).get('names') ?? []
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
