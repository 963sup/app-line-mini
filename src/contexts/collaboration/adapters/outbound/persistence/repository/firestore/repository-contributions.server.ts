import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import { utcDayKey } from '../../../../../../../core/time/time-calendar-day.core.ts'
import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { FieldPath } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryProvider } from './repository-main.server.ts'
import {
  contributionDays,
  contributionInterval,
  contributionPeriod,
} from '../../../../../contracts/repository-persistence.api.ts'

export function readContributions(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  subject: string,
  profileId: string,
  year?: number,
) {
  const { from, until } = contributionPeriod(year, Date.now())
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
        const date = utcDayKey(doc.get('createdAt'))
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
  const { after } = input
  const interval = contributionInterval(input.date, input.year, Date.now())
  return runFirestoreTransaction(
    db,
    async (tx) => {
      const repo = await firestoreRepositories(db).readable(input.repositoryId, subject, tx)
      if (!repo || !interval) return { rows: [], next: null }
      let query = db
        .collection('issues')
        .where('repositoryId', '==', input.repositoryId)
        .where('createdBy', '==', input.profileId)
        .where('createdAt', '>=', interval.from)
        .where('createdAt', '<', interval.until)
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
  readWatchSubjects: (
    scope: TransactionScope,
    repositoryId: string,
  ) => Promise<ReadonlyArray<unknown>>,
  db: Firestore,
  subject: string,
  {
    ownerId,
    repositoryId,
    includeCommunity,
    collection,
  }: {
    ownerId: string
    repositoryId: string
    includeCommunity?: boolean
    collection?: 'stargazers' | 'watchers'
  },
) {
  return runFirestoreTransaction(
    db,
    async (tx, scope) => {
      const eligible = await firestoreRepositories(db).communityReader(
        tx,
        repositoryId,
        subject,
        ownerId,
      )
      if (!eligible) return { status: 'not-found' } as const
      const issues = collection
        ? undefined
        : await tx.get(
            db.collection('issues').where('repositoryId', '==', repositoryId).select('createdBy'),
          )
      const counts = new Map<string, number>()
      for (const issue of issues?.docs ?? []) {
        const uid = issue.get('createdBy')
        if (typeof uid === 'string' && uid.length) counts.set(uid, (counts.get(uid) ?? 0) + 1)
      }
      const contributors = [...counts]
        .map(([uid, count]) => ({ uid, count }))
        .sort((a, b) => b.count - a.count || a.uid.localeCompare(b.uid))
      if (!includeCommunity) return { status: 'ok', contributors } as const
      const [stars, subscriptions] = await Promise.all([
        collection === 'watchers'
          ? { docs: [] }
          : readCompleteView(
              tx,
              db
                .collection('repositoryStars')
                .where('repositoryId', '==', repositoryId)
                .select('subject'),
            ),
        collection === 'stargazers' ? [] : readWatchSubjects(scope, repositoryId),
      ])
      const visible = (ids: ReadonlyArray<unknown>) =>
        [
          ...new Set(
            ids.filter(
              (uid): uid is string => typeof uid === 'string' && uid.length > 0 && eligible(uid),
            ),
          ),
        ].sort()
      const stargazers = visible(stars.docs.map((doc) => doc.get('subject')))
      const watchers = visible(subscriptions)
      return { status: 'ok', contributors, community: { stargazers, watchers } } as const
    },
    { readOnly: true },
  )
}
