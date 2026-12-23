import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { loadHistory } from './repository-version-bodies.server.ts'
import { isDeepStrictEqual } from 'node:util'
import { readIssueTimeline } from './repository-issue-timeline.server.ts'
import type { Firestore } from 'firebase-admin/firestore'
import type { RepositoryProvider } from './repository-main.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import {
  createTag,
  relationDecision,
  retainedCommit,
  withinVersionLimits,
} from '../../../../../contracts/repository-persistence.api.ts'
import type {
  Publication,
  PublicationRecord,
  VersionState,
} from '../../../../../contracts/repository-persistence.api.ts'

type Scope = { ownerId: string; repositoryId: string }
export function publicationStore(
  provider: RepositoryProvider,
  db: Firestore,
  subject: string,
  scope: Scope,
  kind: Publication['kind'] | 'scope' | 'issue-events',
  command?: { requestId: string; fields: Publication },
) {
  const { ownerId, repositoryId } = scope
  const collection = db
    .collection('repositories')
    .doc(repositoryId)
    .collection('repositoryPublications')
  const created_at = new Date().toISOString()
  return runFirestoreTransaction(db, async (tx) => {
    const access = await provider(db).permission(tx, repositoryId, subject)
    if (!access) return { status: 'not-found' } as const
    const status = relationDecision(ownerId, access, { admin: kind === 'hooks', write: !!command })
    if (status !== 'ok') return { status } as const
    const records: Array<PublicationRecord> = []
    const events: Array<{
      id: string
      type: string
      actorId?: string
      issue_number: number
      created_at: string
    }> = []
    const ok = { status: 'ok', records, events } as const
    if (kind === 'issue-events') {
      const issues = await tx.get(
        db
          .collection('issues')
          .where('repositoryId', '==', repositoryId)
          .select('number', 'createdAt', 'createdBy'),
      )
      const numbers = new Map<string, number>()
      for (const issue of issues.docs) {
        const number = issue.get('number') as number
        numbers.set(issue.id, number)
        const created = issue.get('createdAt')
        if (typeof created === 'number')
          events.push({
            id: issue.id,
            actorId: issue.get('createdBy'),
            type: 'opened',
            issue_number: number,
            created_at: new Date(created).toISOString(),
          })
        for (const e of await readIssueTimeline(tx, issue.ref, repositoryId))
          events.push({
            id: e.id,
            actorId: e.actorId,
            type: e.type.slice(6),
            issue_number: number,
            created_at: new Date(e.occurredAt).toISOString(),
          })
      }
      const published = await tx.get(
        db
          .collection('repositories')
          .doc(repositoryId)
          .collection('events')
          .where('repositoryId', '==', repositoryId),
      )
      for (const doc of published.docs) {
        const number = numbers.get(doc.get('issueId'))
        const type = doc.get('type')
        const at = doc.get('occurredAt')
        if (
          number &&
          typeof at === 'number' &&
          ['issue.closed', 'issue.assigned', 'issue.edited'].includes(type)
        )
          events.push({
            id: doc.id,
            actorId: doc.get('actorId'),
            type: type.slice(6),
            issue_number: number,
            created_at: new Date(at).toISOString(),
          })
      }
      events.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
      return ok
    }
    if (kind === 'scope') return ok
    const generation = access.ownerGeneration
    if (!command) {
      const rows = await tx.get(collection.where('kind', '==', kind))
      for (const doc of rows.docs) {
        const row = doc.data() as PublicationRecord
        if (row.kind === kind && (kind !== 'hooks' || row.generation === generation))
          records.push(row)
      }
      records.sort((a, b) => b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id))
      return ok
    }
    const { fields, requestId: id } = command
    if (fields.kind !== kind) return { status: 'invalid' } as const
    const ref = collection.doc(id)
    const prior = (await tx.get(ref)).data() as PublicationRecord | undefined
    if (prior) {
      const expected = {
        ...fields,
        id,
        created_at: prior.created_at,
        actor: subject,
        generation,
        commit: prior.commit,
        ...(prior.releaseNotes !== undefined && { releaseNotes: prior.releaseNotes }),
        ...(prior.association && { association: prior.association }),
      }
      if (!isDeepStrictEqual(prior, expected)) return { status: 'conflict' } as const
      records.push(prior)
      return ok
    }
    let releaseNotes: string | undefined
    let commit: string | null = null
    if (fields.kind !== 'hooks') {
      const root = db.collection('repositoryVersionControls').doc(repositoryId)
      const view =
        fields.kind === 'releases' || (fields.kind === 'comments' && fields.path)
          ? await loadHistory(tx, root)
          : ((await tx.get(root)).data() as VersionState | undefined)
      if (!view) return { status: 'not-found' } as const
      const target =
        fields.kind === 'comments'
          ? fields.commit_id
          : fields.kind === 'statuses'
            ? fields.sha
            : fields.kind === 'deployments'
              ? fields.ref
              : fields.target_commitish || view.defaultBranch
      commit = retainedCommit(view, target) ?? null
      if (!commit) return { status: 'not-found' } as const
      if (fields.kind === 'comments' && fields.path) {
        const entry = view.commits
          .find((c) => c.id === commit)
          ?.snapshot.find((item) => item.resourceId === fields.path)
        if (entry?.kind !== 'data') return { status: 'not-found' } as const
        const line = fields.line ?? fields.position
        if (line !== undefined && line > entry.content.split('\n').length)
          return { status: 'invalid' } as const
      }
      if (fields.kind === 'deployments' && fields.required_contexts?.length) {
        const checks = await tx.get(
          collection.where('kind', '==', 'statuses').where('commit', '==', commit),
        )
        const latest = new Map<string, PublicationRecord>()
        for (const doc of checks.docs) {
          const check = doc.data() as PublicationRecord
          if (check.kind !== 'statuses' || check.commit !== commit) continue
          const previous = latest.get(check.context)
          if (
            !previous ||
            check.created_at > previous.created_at ||
            (check.created_at === previous.created_at && check.id < previous.id)
          )
            latest.set(check.context, check)
        }
        if (
          !fields.required_contexts.every((context) => {
            const check = latest.get(context)
            return check?.kind === 'statuses' && check.state === 'success'
          })
        )
          return { status: 'conflict' } as const
      }
      if (fields.kind === 'releases') {
        if (fields.prerelease && fields.make_latest === 'true')
          return { status: 'invalid' } as const
        if (fields.discussion_category_name) {
          const key = stableTupleKey([repositoryId, fields.discussion_category_name.toLowerCase()])
          const categoryId = (await tx.get(db.collection('discussionCategoryNames').doc(key))).get(
            'categoryId',
          )
          if (typeof categoryId !== 'string') return { status: 'not-found' } as const
          const category = await tx.get(db.collection('discussionCategories').doc(categoryId))
          if (
            category.get('repositoryId') !== repositoryId ||
            category.get('name') !== fields.discussion_category_name
          )
            return { status: 'not-found' } as const
          const site = await tx.get(db.collection('repositories').doc(repositoryId))
          if (site.get('features.discussions') === false) return { status: 'forbidden' } as const
        }
        if (fields.generate_release_notes) {
          const source = view.commits.find((entry) => entry.id === commit)
          if (!source) return { status: 'not-found' } as const
          releaseNotes = source.message + '\n\n' + source.snapshot.length + ' resources'
          if (fields.body.length + releaseNotes.length + 2 > 4096)
            return { status: 'invalid' } as const
        }
        const tags = view.tags ?? []
        const existing = tags.find((t) => t.name === fields.tag_name)
        const others = await tx.get(collection.where('kind', '==', 'releases'))
        if (
          others.docs.some((d) => d.get('tag_name') === fields.tag_name) ||
          (existing && existing.commitId !== commit)
        )
          return { status: 'conflict' } as const
        if (!existing) {
          const source = view.commits.find((entry) => entry.id === commit)
          const tag = source && createTag(fields.tag_name, source, subject, Date.parse(created_at))
          if (!tag) return { status: 'invalid' } as const
          const next = [...tags, tag]
          if (!withinVersionLimits({ ...view, tags: next })) return { status: 'limit' } as const
          tx.update(root, { tags: next })
        }
      }
    }
    const association = ownerId === subject ? ('OWNER' as const) : ('COLLABORATOR' as const)
    const row = {
      ...fields,
      ...(fields.kind === 'comments' && { association }),
      ...(releaseNotes !== undefined && { releaseNotes }),
      id,
      actor: subject,
      created_at,
      generation,
      commit,
    }
    tx.create(ref, row)
    records.push(row)
    return ok
  })
}
