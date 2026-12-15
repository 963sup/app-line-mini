import { readCompleteView } from './read-complete-view.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { FieldPath } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryProvider } from './repository.server.ts'
import {
  contributionDays,
  contributionPeriod,
} from '../../../../contexts/repository/contracts/persistence.ts'

export function readContributions(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  profileId: string,
  year?: number,
) {
  const { from, until } = contributionPeriod(year)
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const issues = await readCompleteView(
        tx,
        db
          .collection('issues')
          .where('createdBy', '==', profileId)
          .where('createdAt', '>=', from)
          .where('createdAt', '<', until)
          .select('createdAt', 'repositoryId'),
        5000,
      )
      const ids = [...new Set(issues.docs.map((doc) => String(doc.get('repositoryId'))))]
      const store = firestoreRepositories(db)
      const repositories = new Map(
        await Promise.all(
          ids.map(async (id) => [id, await store.readable(id, subject, tx)] as const),
        ),
      )
      const counts = new Map<string, Record<string, number>>()
      const months = new Map<string, Map<string, number>>()
      for (const doc of issues.docs) {
        const id = String(doc.get('repositoryId'))
        if (!repositories.get(id)) continue
        const date = new Date(doc.get('createdAt')).toISOString().slice(0, 10)
        const byRepository = counts.get(date) ?? (Object.create(null) as Record<string, number>)
        byRepository[id] = (byRepository[id] ?? 0) + 1
        counts.set(date, byRepository)
        const month = date.slice(0, 7)
        const group = months.get(month) ?? new Map<string, number>()
        group.set(id, (group.get(id) ?? 0) + 1)
        months.set(month, group)
      }
      return {
        daily: contributionDays(from, until).map((date) => ({
          date,
          count: Object.values(counts.get(date) ?? {}).reduce((sum, n) => sum + n, 0),
          repositories: counts.get(date) ?? {},
        })),
        months: [...months]
          .sort(([a], [b]) => b.localeCompare(a))
          .map(([month, group]) => ({
            month,
            repositories: [...group]
              .map(([id, count]) => ({ id, name: repositories.get(id)!.name, count }))
              .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id)),
          })),
      }
    },
    { readOnly: true },
  )
}

export function readContributionIssues(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  input: {
    profileId: string
    repositoryId: string
    date: string
    year?: number
    after?: { time: number; id: string }
  },
) {
  const { date, after } = input
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(date)) throw new Error('無效的日期')
  const start = Date.parse((date.length === 7 ? date + '-01' : date) + 'T00:00:00Z')
  if (!Number.isFinite(start) || !new Date(start).toISOString().startsWith(date))
    throw new Error('無效的日期')
  const next = new Date(start)
  if (date.length === 7) next.setUTCMonth(next.getUTCMonth() + 1)
  else next.setUTCDate(next.getUTCDate() + 1)
  const period = contributionPeriod(input.year)
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const repo = await firestoreRepositories(db).readable(input.repositoryId, subject, tx)
      if (!repo || next.getTime() <= period.from || start >= period.until)
        return { rows: [], next: null }
      let query = db
        .collection('issues')
        .where('repositoryId', '==', input.repositoryId)
        .where('createdBy', '==', input.profileId)
        .where('createdAt', '>=', Math.max(period.from, start))
        .where('createdAt', '<', Math.min(period.until, next.getTime()))
        .orderBy('createdAt', 'desc')
        .orderBy(FieldPath.documentId(), 'desc')
      if (after) query = query.startAfter(after.time, after.id)
      const result = await tx.get(query.limit(21).select('number', 'title', 'createdAt'))
      const rows = result.docs.slice(0, 20).map((doc) => ({
        id: doc.id,
        number: Number(doc.get('number')),
        title: String(doc.get('title')),
        time: Number(doc.get('createdAt')),
        ownerId: repo.ownerId,
      }))
      const last = rows.at(-1)
      return { rows, next: result.size > 20 && last ? { time: last.time, id: last.id } : null }
    },
    { readOnly: true },
  )
}

export function readRepositoryContributors(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  { ownerId, repositoryId }: { ownerId: string; repositoryId: string },
) {
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const repository = await firestoreRepositories(db).readable(repositoryId, subject, tx)
      if (repository?.ownerId !== ownerId) return { status: 'not-found' } as const
      const issues = await tx.get(
        db.collection('issues').where('repositoryId', '==', repositoryId).select('createdBy'),
      )
      const counts = new Map<string, number>()
      for (const issue of issues.docs) {
        const uid = issue.get('createdBy')
        if (typeof uid === 'string' && uid.length) counts.set(uid, (counts.get(uid) ?? 0) + 1)
      }
      const contributors = [...counts]
        .map(([uid, count]) => ({ uid, count }))
        .sort((a, b) => b.count - a.count || a.uid.localeCompare(b.uid))
      return { status: 'ok', contributors } as const
    },
    { readOnly: true },
  )
}
