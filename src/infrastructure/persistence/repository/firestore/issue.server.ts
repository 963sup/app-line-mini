import type { AccountExists, ReadableMentions } from './readable-mentions.server.ts'
import { issueGraphLimits } from '../../../../contexts/repository/contracts/index.ts'
import { canAdvanceVersion } from '../../../../core/resource/version.ts'
import { readWorkPositions } from './classifications.server.ts'
import { versionReader } from './version-control.server.ts'
import { readCommentParticipantPage } from './comment-participants.server.ts'
import { readCompleteView } from './read-complete-view.server.ts'
import type { firestoreClassifications as ImportedFirestoreClassifications } from './classifications.server.ts'
import { readSnapshots } from '../../../integrations/firebase-admin/firestore/query-documents.server.ts'
import { stableTupleKey } from '../../firestore/stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../integrations/firebase-admin/firestore/unit-of-work.server.ts'
import type { RepositoryProvider, RepositoryScope } from './repository.server.ts'
import {
  canEditIssueContent,
  canReactToIssueComment,
  changeIssue,
  changeIssueComment,
  collaborationEvent,
  collaborationEventId,
  initialIssueState,
  listIssueParticipants,
  resolveBlockIssue,
  retainCommentHistory,
} from '../../../../contexts/repository/contracts/persistence.ts'
import type {
  CommentRevision,
  ContentBlock,
  IssueChange,
  IssueContentPatch,
  IssueEditFacts,
  IssueEditTarget,
  ManageIssue,
} from '../../../../contexts/repository/contracts/persistence.ts'
import { firestoreTransaction } from '../../../integrations/firebase-admin/firestore/transaction-scope.server.ts'
import type {
  Issue,
  IssueAssigned,
  IssueAssignment,
  IssueClosed,
  IssueContentRevision,
  IssueSource,
  IssueSourceProjection,
  IssueSourceSelection,
  IssueTimelineEvent,
  ReadableIssueSource,
  RepositoryEvent,
  RepositoryEventBus,
} from '../../../../contexts/repository/contracts/index.ts'
import type { TransactionScope } from '../../../../core/transaction/scope.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { readCommentReactions, writeCommentReaction } from './comment-reactions.server.ts'
import { readIssueTimeline, recordIssueTimeline } from './issue-timeline.server.ts'

type FileRevisionProvider = (
  scope: TransactionScope,
  repositoryId: string,
  revisionId: string,
) => Promise<{ fileId: string; title: string; version: number } | undefined>
type ClassificationProvider = (
  db: Firestore,
  scope: RepositoryScope,
) => Pick<
  ReturnType<typeof ImportedFirestoreClassifications>,
  'copyDiscussionLabels' | 'copyBlockLabels'
>

type Scope = Omit<RepositoryScope, 'repositoryId'> & { id: string }
/** 持久化 Issue 狀態，不儲存查詢投影。 */
type IssueDocument = Omit<
  Issue,
  | 'id'
  | 'evidence'
  | 'relations'
  | 'comments'
  | 'participants'
  | 'timelineEvents'
  | 'contentHistory'
  | 'canEditContent'
> & { createIntentHash?: string; copyOrigin?: ContentBlock['copyOrigin'] }
const createIntentHash = (
  title: string,
  content: Pick<Issue, 'body' | 'sourceDiscussionId' | 'sourceBlock'>,
) =>
  stableTupleKey([
    title,
    content.body ?? '',
    content.sourceDiscussionId ?? '',
    ...(content.sourceBlock
      ? [
          content.sourceBlock.branch,
          content.sourceBlock.commitId,
          content.sourceBlock.documentId,
          content.sourceBlock.blockId,
        ]
      : []),
  ])

export function firestoreIssues(
  firestoreRepositories: RepositoryProvider,
  accountUserExists: AccountExists,
  fileRevision: FileRevisionProvider,
  readableMentions: ReadableMentions,
  firestoreClassifications: ClassificationProvider,
  defaultEvents: Pick<RepositoryEventBus<TransactionScope>, 'publish'>,
  db: Firestore,
) {
  const issues = db.collection('issues')
  const counts = db.collection('issueNumbers')
  const assignments = db.collection('issueAssignments')
  const repositories = firestoreRepositories(db)

  function source(data: IssueDocument | undefined): IssueSource | undefined {
    if (!data || typeof data.repositoryId !== 'string') return undefined
    return {
      repositoryId: data.repositoryId,
      number: Number(data.number),
      title: String(data.title),
      closeReason: data.closeReason ?? null,
    }
  }

  async function readSource(transaction: Transaction, id: string) {
    return source((await transaction.get(issues.doc(id))).data() as IssueDocument | undefined)
  }

  async function readableSource(transaction: Transaction, id: string, subject: string) {
    const issue = await readSource(transaction, id)
    if (!issue) return undefined
    const repository = await repositories.readable(issue.repositoryId, subject, transaction)
    return repository && { ...issue, ownerId: repository.ownerId, repositoryName: repository.name }
  }

  async function findIssueId(transaction: Transaction, repositoryId: string, number: number) {
    const result = await transaction.get(
      issues.where('repositoryId', '==', repositoryId).where('number', '==', number).limit(1),
    )
    return result.docs[0]?.id
  }

  async function listAssignments(transaction: Transaction, recipientId: string) {
    const result = await transaction.get(assignments.where('recipientId', '==', recipientId))
    return result.docs.map((doc) => assignment(doc.id, doc.data() as IssueAssignment))
  }

  function assignment(id: string, { issueId, version, recipientId, occurredAt }: IssueAssignment) {
    return { id, issueId, version, recipientId, occurredAt }
  }

  async function findAssignment(
    transaction: Transaction,
    issueId: string,
    version: number,
    recipientId: string,
  ) {
    const id = stableTupleKey([issueId, String(version), recipientId])
    const event = (await transaction.get(assignments.doc(id))).data() as IssueAssignment | undefined
    return event?.recipientId === recipientId ? assignment(id, event) : undefined
  }

  async function prepareAssigneeRemoval(scope: TransactionScope, subject: string) {
    const { transaction: read } = firestoreTransaction(scope)
    const [notices, assigned] = await Promise.all([
      read.get(assignments.where('recipientId', '==', subject)),
      read.get(issues.where('assigneeId', '==', subject)),
    ])
    if (assigned.docs.some((doc) => !canAdvanceVersion(doc.get('version')))) return
    return {
      apply() {
        const { transaction } = firestoreTransaction(scope)
        for (const notice of notices.docs) transaction.delete(notice.ref)
        for (const issue of assigned.docs)
          transaction.update(issue.ref, {
            assigneeId: null,
            version: Number(issue.get('version')) + 1,
          })
      },
    }
  }

  function readableScope(
    transaction: Transaction,
    scope: Scope,
    required: 'read' | 'triage' | 'write',
  ) {
    return repositories.scope(transaction, { ...scope, repositoryId: scope.id }, required)
  }

  async function create(
    atomic: TransactionScope,
    scope: Scope,
    id: string,
    title: string,
    content: Pick<Issue, 'body' | 'sourceDiscussionId' | 'sourceBlock'> = {},
    bus = defaultEvents,
  ) {
    const { db: activeDb, transaction } = firestoreTransaction(atomic)
    if (activeDb !== db) throw Error('交易範圍與資料庫不一致')
    const repository = await readableScope(
      transaction,
      scope,
      content.sourceBlock ? 'write' : 'read',
    )
    if (!repository) return undefined
    const reference = issues.doc(id)
    const counter = counts.doc(scope.id)
    const [snapshot, numbered] = await readSnapshots(transaction, [reference, counter])
    const current = snapshot.data() as IssueDocument | undefined
    if (current) {
      const matches =
        current.createIntentHash !== undefined
          ? current.createIntentHash === createIntentHash(title, content)
          : !content.sourceBlock &&
            !current.sourceBlock &&
            current.title === title &&
            current.body === content.body &&
            current.sourceDiscussionId === content.sourceDiscussionId
      if (current.repositoryId !== scope.id || !matches) return undefined
      // Comments and edits can change the live mentions. Never infer the original
      // audience from a later revision or resolve it again against today's roster.
      let mentions = current.mentionedUserIds
      if ((current.collaborationRevision ?? 1) > 1 || (current.contentRevision ?? 1) > 1) {
        const eventRef = db
          .collection('repositories')
          .doc(scope.id)
          .collection('events')
          .doc(collaborationEventId('issue', id, 1))
        const event = (await transaction.get(eventRef)).data() as RepositoryEvent | undefined
        mentions =
          event?.type === 'issue.created' &&
          event.repositoryId === scope.id &&
          event.resourceId === id
            ? [...event.mentionedUserIds]
            : undefined
      }
      return {
        id,
        repositoryId: current.repositoryId,
        number: current.number,
        title,
        ...content,
        createdBy: current.createdBy,
        createdAt: current.createdAt,
        updatedAt: current.createdAt,
        createIntentHash: current.createIntentHash,
        collaborationRevision: 1,
        ...(mentions?.length && { mentionedUserIds: mentions }),
        ...initialIssueState(),
      }
    }
    if (repository.archived) return undefined
    const number = Number(numbered.get('last') ?? 0) + 1
    const now = Date.now()
    const mentionedUserIds = await readableMentions(atomic, scope.id, content.body)
    const issue: IssueDocument = {
      repositoryId: scope.id,
      number,
      title,
      ...content,
      createdBy: scope.subject,
      createdAt: now,
      updatedAt: now,
      createIntentHash: createIntentHash(title, content),
      collaborationRevision: 1,
      ...(mentionedUserIds.length ? { mentionedUserIds } : {}),
      ...initialIssueState(),
    }
    if (content.sourceBlock) {
      const state = await versionReader(db, repositories, transaction).state(scope.id)
      if (!state || state.repositoryId !== scope.id || content.sourceDiscussionId) return
      const resolved = resolveBlockIssue(state, content.sourceBlock)
      if (!resolved) return
      if (resolved.copyOrigin) issue.copyOrigin = resolved.copyOrigin
      await firestoreClassifications(db, { ...scope, repositoryId: scope.id }).copyBlockLabels(
        atomic,
        resolved.labelIds,
        id,
      )
    }
    if (content.sourceDiscussionId)
      await firestoreClassifications(db, { ...scope, repositoryId: scope.id }).copyDiscussionLabels(
        atomic,
        content.sourceDiscussionId,
        id,
      )
    transaction.create(reference, issue)
    transaction.set(counter, { last: number })
    bus.publish(
      atomic,
      collaborationEvent({
        type: 'issue.created',
        repositoryId: scope.id,
        resourceKind: 'issue',
        resourceId: id,
        number,
        actorId: scope.subject,
        occurredAt: now,
        collaborationRevision: 1,
        mentionedUserIds,
        participantIds: [],
      }),
    )
    return { id, ...issue }
  }

  async function change(
    bus: RepositoryEventBus<TransactionScope>,
    scope: Scope,
    id: string,
    version: number,
    command: IssueChange,
    expectedNumber?: number,
  ) {
    const committed = await runFirestoreTransaction(db, async (transaction, atomic) => {
      const repository = await readableScope(transaction, scope, 'triage')
      if (!repository || repository.archived) return undefined
      const reference = issues.doc(id)
      const current = (await transaction.get(reference)).data() as IssueDocument | undefined
      if (
        current?.repositoryId !== scope.id ||
        (expectedNumber !== undefined && current.number !== expectedNumber)
      )
        return undefined
      const state = changeIssue(current, version, command)
      if (!state) return undefined
      const publishes =
        command.action !== 'assign' ||
        (command.assigneeId !== null && command.assigneeId !== current.assigneeId)
      if (publishes && !canAdvanceVersion(current.collaborationRevision ?? 0)) return undefined
      const next: IssueDocument = {
        ...current,
        ...state,
        updatedAt: Math.max(Date.now(), current.updatedAt ?? 0),
      }
      let published: RepositoryEvent | undefined
      if (command.action === 'assign') {
        const recipient = command.assigneeId
        if (recipient !== null) {
          if (
            !(await accountUserExists(atomic, recipient)) ||
            !(await repositories.readable(scope.id, recipient, transaction))
          )
            return undefined
          if (recipient !== current.assigneeId) {
            const event = {
              type: 'issue.assigned',
              actorId: scope.subject,
              id: stableTupleKey([id, String(next.version), recipient]),
              repositoryId: scope.id,
              issueId: id,
              version: next.version,
              recipientId: recipient,
              collaborationRevision: (current.collaborationRevision ?? 0) + 1,
              occurredAt: Date.now(),
            } satisfies IssueAssigned
            next.collaborationRevision = event.collaborationRevision
            transaction.create(assignments.doc(event.id), event)
            published = event
          }
        }
      } else if (command.action === 'close') {
        const event = {
          type: 'issue.closed',
          id: stableTupleKey([id, String(next.version)]),
          repositoryId: scope.id,
          issueId: id,
          number: current.number,
          version: next.version,
          actorId: scope.subject,
          occurredAt: Date.now(),
          reason: command.reason,
          collaborationRevision: (current.collaborationRevision ?? 0) + 1,
          participantIds: [current.createdBy, current.assigneeId].filter(
            (candidateId): candidateId is string => !!candidateId,
          ),
        } satisfies IssueClosed
        next.collaborationRevision = event.collaborationRevision
        published = event
      }
      if (command.action === 'reopen') {
        next.collaborationRevision = (current.collaborationRevision ?? 0) + 1
        published = collaborationEvent({
          type: 'issue.reopened',
          repositoryId: scope.id,
          resourceKind: 'issue',
          resourceId: id,
          number: current.number,
          actorId: scope.subject,
          occurredAt: next.updatedAt!,
          collaborationRevision: next.collaborationRevision,
          mentionedUserIds: [],
          participantIds: [current.createdBy, current.assigneeId].filter(
            (candidateId): candidateId is string => !!candidateId,
          ),
        })
        recordIssueTimeline(transaction, reference, scope.id, scope.subject, {
          type: 'issue.reopened',
        })
      }
      if (
        command.action === 'assign' &&
        current.assigneeId &&
        current.assigneeId !== command.assigneeId
      )
        recordIssueTimeline(transaction, reference, scope.id, scope.subject, {
          type: 'issue.unassigned',
          recipientId: current.assigneeId,
        })
      if (published) bus.publish(atomic, published)
      transaction.set(reference, next)
      return { issue: { id, ...next }, published }
    })
    if (committed?.published) await bus.dispatch(committed.published)
    return committed?.issue
  }

  return {
    async participantPage(
      scope: TransactionScope,
      repositoryId: string,
      id: string,
      occurredAt: number,
      revision: number,
      after?: string,
    ) {
      const { transaction } = firestoreTransaction(scope)
      const currentSource = await transaction.get(issues.doc(id))
      if (currentSource.get('repositoryId') !== repositoryId) return { recipients: [] }
      return readCommentParticipantPage(
        transaction,
        issues.doc(id).collection('comments'),
        occurredAt,
        revision,
        after,
      )
    },
    async readEdit(
      this: void,
      scope: TransactionScope,
      target: IssueEditTarget,
    ): Promise<IssueEditFacts | undefined> {
      const { transaction } = firestoreTransaction(scope)
      const access = await repositories.permission(transaction, target.repositoryId, target.subject)
      if (!access?.canRead || access.ownerId !== target.ownerId) return undefined
      const id = await findIssueId(transaction, target.repositoryId, target.issueNumber)
      if (!id) return undefined
      const current = (await transaction.get(issues.doc(id))).data() as IssueDocument | undefined
      if (
        !current ||
        current.repositoryId !== target.repositoryId ||
        current.number !== target.issueNumber
      )
        return undefined
      return { issue: { ...current, id }, canWrite: access.writeRole, archived: access.archived }
    },
    editMentions(this: void, scope: TransactionScope, repositoryId: string, body: string) {
      return readableMentions(scope, repositoryId, body)
    },
    saveEdit(
      this: void,
      scope: TransactionScope,
      issue: Issue,
      patch: IssueContentPatch,
      history: IssueContentRevision,
    ) {
      const { transaction } = firestoreTransaction(scope)
      const ref = issues.doc(issue.id)
      transaction.create(ref.collection('contentRevisions').doc(String(history.revision)), history)
      // Older records had no creation receipt. Capture the known original intent on their first actual edit.
      const existing = issue as IssueDocument
      transaction.update(ref, {
        ...patch,
        createIntentHash: existing.createIntentHash ?? createIntentHash(issue.title, issue),
      })
    },
    create,
    readSource,
    readableSource,
    async readableSources(
      scope: TransactionScope,
      input: IssueSourceSelection,
      subject: string,
      projection: IssueSourceProjection = 'source',
    ) {
      const { transaction } = firestoreTransaction(scope)
      const candidates = 'byRepository' in input ? input.byRepository : undefined
      const checked = candidates
        ? await repositories.readableMany([...candidates.keys()], subject, transaction)
        : undefined
      const ids =
        'byRepository' in input
          ? [...input.byRepository].flatMap(([repositoryId, inputIds]) =>
              checked?.has(repositoryId) ? inputIds : [],
            )
          : input
      if (!ids.length)
        return new Map<string, NonNullable<Awaited<ReturnType<typeof readableSource>>>>()
      const snapshots = await transaction.getAll(...[...new Set(ids)].map((id) => issues.doc(id)))
      const rows = snapshots.flatMap((doc) => {
        const issue = source(doc.data() as IssueDocument | undefined)
        return issue ? [{ id: doc.id, issue }] : []
      })
      const allowed =
        checked ??
        (await repositories.readableMany(
          [...new Set(rows.map((row) => row.issue.repositoryId))],
          subject,
          transaction,
        ))
      const result = new Map<string, ReadableIssueSource>(
        rows.flatMap(({ id, issue }) => {
          const repo = allowed.get(issue.repositoryId)
          return repo && (!candidates || candidates.get(issue.repositoryId)?.includes(id))
            ? [[id, { ...issue, ownerId: repo.ownerId, repositoryName: repo.name }] as const]
            : []
        }),
      )
      if (projection === 'graph') {
        const records = new Map(snapshots.map((doc) => [doc.id, doc]))
        const visible = [...result.keys()]
        if (visible.length > issueGraphLimits.issues) return result
        // Do not publish a prefix if a bounded source query could be incomplete.
        const graph = new Map<string, NonNullable<ReadableIssueSource['graph']>>()
        for (const id of visible) {
          const doc = records.get(id)
          const block = doc?.get('sourceBlock') as Issue['sourceBlock']
          graph.set(id, {
            open: doc?.get('closeReason') === null,
            outgoing: [],
            evidence: [],
            ...(block && { source: block }),
          })
        }
        let remaining = issueGraphLimits.relations,
          files = issueGraphLimits.evidence
        for (let offset = 0; offset < visible.length; offset += 30) {
          const chunk = visible.slice(offset, offset + 30)
          const [links, proofs] = await Promise.all([
            transaction.get(
              db
                .collection('issueRelations')
                .where('sourceId', 'in', chunk)
                .limit(remaining + 1),
            ),
            transaction.get(
              db
                .collection('issueEvidence')
                .where('issueId', 'in', chunk)
                .limit(files + 1),
            ),
          ])
          remaining -= links.size
          files -= proofs.size
          if (remaining < 0 || files < 0) return result
          for (const link of links.docs) {
            const from = link.get('sourceId'),
              to = link.get('targetId'),
              kind = link.get('kind')
            const start = result.get(from),
              end = result.get(to)
            if (
              !start ||
              !end ||
              start.repositoryId !== link.get('sourceRepositoryId') ||
              end.repositoryId !== link.get('targetRepositoryId') ||
              (kind !== 'blocks' && kind !== 'sub-issue')
            )
              continue
            graph.get(from)?.outgoing.push({ kind, targetId: to })
          }
          for (const proof of proofs.docs) {
            const id = proof.get('issueId'),
              issue = result.get(id)
            if (!issue || issue.repositoryId !== proof.get('repositoryId')) continue
            const revisionId = String(proof.get('revisionId'))
            const revision = await fileRevision(scope, issue.repositoryId, revisionId)
            if (revision && revision.fileId === proof.get('fileId'))
              graph.get(id)?.evidence.push({
                fileId: revision.fileId,
                revisionId,
                title: revision.title,
                version: revision.version,
              })
          }
        }
        for (const [id, issue] of result) issue.graph = graph.get(id)
        return result
      }
      if (projection === 'project' && result.size) {
        const origins = new Map<string, NonNullable<ContentBlock['copyOrigin']>>()
        for (const doc of snapshots) {
          const origin = (doc.data() as IssueDocument | undefined)?.copyOrigin
          if (origin && result.has(doc.id)) origins.set(doc.id, origin)
        }
        await readWorkPositions(db, transaction, result, origins)
        // Read only assignments belonging to authorized Issues, then validate both source edges.
        const assignmentDocs = await transaction.getAll(
          ...[...result.keys()].map((id) => db.collection('issueMilestones').doc(id)),
        )
        const currentIds = [
          ...new Set(
            assignmentDocs.flatMap((edge) => {
              const issue = result.get(edge.id)
              const id = edge.get('milestoneId')
              return issue &&
                edge.get('repositoryId') === issue.repositoryId &&
                typeof id === 'string' &&
                id &&
                !id.includes('/')
                ? [id]
                : []
            }),
          ),
        ]
        if (currentIds.length) {
          const records = await transaction.getAll(
            ...currentIds.map((id) => db.collection('milestones').doc(id)),
          )
          const byId = new Map(records.map((record) => [record.id, record]))
          for (const edge of assignmentDocs) {
            const issue = result.get(edge.id)
            const record = byId.get(edge.get('milestoneId'))
            if (
              !issue ||
              edge.get('repositoryId') !== issue.repositoryId ||
              !record ||
              record.get('repositoryId') !== issue.repositoryId
            )
              continue
            const state = record.get('state')
            if (state !== 'open' && state !== 'closed') continue
            issue.milestone = {
              id: record.id,
              number: Number(record.get('number')),
              title: String(record.get('title')),
              dueOn: record.get('dueOn') ?? null,
              state,
            }
          }
        }
      }
      return result
    },
    findIssueId,
    listAssignments,
    findAssignment,
    prepareAssigneeRemoval,
    commands(
      scope: Scope,
      bus: RepositoryEventBus<TransactionScope>,
      expectedNumber?: number,
    ): ManageIssue {
      return {
        comment: async (id, requestId, body) => {
          const committed = await runFirestoreTransaction(db, async (transaction, atomic) => {
            const repository = await readableScope(transaction, scope, 'read')
            if (!repository || repository.archived) return undefined
            const issue = issues.doc(id)
            const comment = issue
              .collection('comments')
              .doc(stableTupleKey([scope.subject, requestId]))
            const [inputSource, prior] = await readSnapshots(transaction, [issue, comment])
            const current = inputSource.data() as IssueDocument | undefined
            if (
              current?.repositoryId !== scope.id ||
              (expectedNumber !== undefined && current.number !== expectedNumber)
            )
              return undefined
            if (
              prior.exists &&
              (prior.get('deleted') ||
                (prior.get('createBodyHash') ?? stableTupleKey([String(prior.get('body'))])) !==
                  stableTupleKey([body]))
            )
              return undefined
            if (prior.exists) return { issue: { ...current, id } }
            if (!canAdvanceVersion(current.collaborationRevision ?? 0)) return undefined
            const now = Date.now()
            const mentions = await readableMentions(atomic, scope.id, body)
            const activity = {
              collaborationRevision: (current.collaborationRevision ?? 0) + 1,
              updatedAt: Math.max(now, current.updatedAt ?? 0),
              mentionedUserIds: [...new Set([...(current.mentionedUserIds ?? []), ...mentions])],
            }
            transaction.create(comment, {
              body,
              createBodyHash: stableTupleKey([body]),
              version: 1,
              authorId: scope.subject,
              createdAt: now,
              collaborationRevision: activity.collaborationRevision,
              ...(mentions.length ? { mentionedUserIds: mentions } : {}),
            })
            const event = collaborationEvent({
              type: 'issue.commented',
              repositoryId: scope.id,
              resourceKind: 'issue',
              resourceId: id,
              number: current.number,
              actorId: scope.subject,
              occurredAt: now,
              collaborationRevision: activity.collaborationRevision,
              mentionedUserIds: mentions,
              participantIds: [current.createdBy, current.assigneeId].filter(
                (candidateId): candidateId is string => !!candidateId,
              ),
            })
            bus.publish(atomic, event)
            transaction.update(issue, activity)
            return { issue: { ...current, ...activity, id }, event }
          })
          if (committed?.event) await bus.dispatch(committed.event)
          return committed?.issue
        },
        reactToComment: (id, command) =>
          runFirestoreTransaction(db, async (transaction) => {
            const repository = await readableScope(transaction, scope, 'read')
            if (!repository || repository.archived) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(command.commentId)
            const [inputSource, record] = await readSnapshots(transaction, [issue, comment])
            const current = inputSource.data() as IssueDocument | undefined
            if (
              !record.exists ||
              current?.repositoryId !== scope.id ||
              (expectedNumber !== undefined && current.number !== expectedNumber) ||
              !canReactToIssueComment({ deleted: record.get('deleted') })
            )
              return undefined
            return (await writeCommentReaction(transaction, comment, scope.subject, command))
              ? { ...current, id }
              : undefined
          }),
        reviseComment: (id, command) =>
          runFirestoreTransaction(db, async (transaction, atomic) => {
            const repository = await readableScope(
              transaction,
              scope,
              command.action === 'moderate-comment' ? 'write' : 'read',
            )
            if (!repository || repository.archived) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(command.commentId)
            const [inputSource, record] = await readSnapshots(transaction, [issue, comment])
            const current = inputSource.data() as IssueDocument | undefined
            if (
              !record.exists ||
              current?.repositoryId !== scope.id ||
              (expectedNumber !== undefined && current.number !== expectedNumber)
            )
              return undefined
            const revision = changeIssueComment(
              {
                authorId: record.get('authorId'),
                version: record.get('version'),
                deleted: record.get('deleted'),
              },
              scope.subject,
              command,
              command.action === 'moderate-comment',
            )
            if (!revision) return undefined
            const now = Date.now()
            const mentions = await readableMentions(atomic, scope.id, revision.body)
            const activity = {
              updatedAt: Math.max(now, current.updatedAt ?? 0),
              mentionedUserIds: [...new Set([...(current.mentionedUserIds ?? []), ...mentions])],
            }
            // Preserve actual previous revisions on live comments; removal clears all retained text.
            transaction.update(comment, {
              ...revision,
              history: retainCommentHistory(
                (record.get('history') ?? []) as Array<CommentRevision>,
                { version: record.get('version') ?? 1, body: String(record.get('body')) },
                scope.subject,
                now,
                command.action !== 'edit-comment',
              ),
              createBodyHash:
                record.get('createBodyHash') ?? stableTupleKey([String(record.get('body'))]),
              updatedAt: now,
              mentionedUserIds: mentions,
            })
            transaction.update(issue, activity)
            return { ...current, ...activity, id }
          }),
        create: async (requestId, title, body, sourceBlock) => {
          const created = await runFirestoreTransaction(db, (_, atomic) =>
            create(
              atomic,
              scope,
              stableTupleKey([scope.id, scope.subject, requestId]),
              title,
              { ...(body ? { body } : {}), ...(sourceBlock ? { sourceBlock } : {}) },
              bus,
            ),
          )
          if (created?.createdAt !== undefined)
            await bus.dispatch(
              collaborationEvent({
                type: 'issue.created',
                repositoryId: scope.id,
                resourceKind: 'issue',
                resourceId: created.id,
                number: created.number,
                actorId: scope.subject,
                occurredAt: created.createdAt,
                collaborationRevision: 1,
                mentionedUserIds: [],
                participantIds: [],
              }),
            )
          return created
        },
        change: (id, version, command) => change(bus, scope, id, version, command, expectedNumber),
      }
    },
    list(scope: Scope, detailNumber?: number) {
      return runFirestoreTransaction(
        db,
        async (transaction, atomic) => {
          if (!(await readableScope(transaction, scope, 'read'))) return []
          const localIssues = issues.where('repositoryId', '==', scope.id)
          const detail =
            detailNumber === undefined
              ? undefined
              : await readCompleteView(
                  transaction,
                  localIssues.where('number', '==', detailNumber),
                  1,
                )
          if (detail?.empty) return []
          const detailId = detail?.size === 1 ? detail.docs[0]?.id : undefined
          const edges = db.collection('issueRelations')
          const evidenceQuery = db.collection('issueEvidence').where('repositoryId', '==', scope.id)
          const sourceQuery = edges.where('sourceRepositoryId', '==', scope.id)
          const targetQuery = edges.where('targetRepositoryId', '==', scope.id)
          // Detail reads narrow dependent facts to the resolved source identity. Lists retain their original scope.
          const [snapshots, evidence, inputSource, target] = await Promise.all([
            detail ?? readCompleteView(transaction, localIssues),
            readCompleteView(
              transaction,
              detailId ? evidenceQuery.where('issueId', '==', detailId) : evidenceQuery,
            ),
            readCompleteView(
              transaction,
              detailId ? sourceQuery.where('sourceId', '==', detailId) : sourceQuery,
            ),
            readCompleteView(
              transaction,
              detailId ? targetQuery.where('targetId', '==', detailId) : targetQuery,
            ),
          ])
          const results = new Map(
            snapshots.docs.map((doc): [string, Issue] => [
              doc.id,
              { id: doc.id, ...(doc.data() as IssueDocument) },
            ]),
          )
          if (detailNumber !== undefined) {
            const issue = [...results.values()].find(
              (candidateIssue) => candidateIssue.number === detailNumber,
            )
            if (issue) {
              const access = await repositories.permission(transaction, scope.id, scope.subject)
              issue.canEditContent = Boolean(
                access?.canRead &&
                !access.archived &&
                canEditIssueContent(issue, scope.subject, access.writeRole),
              )
              // Read only source-owned facts under the same authorization snapshot.
              const [comments, events, localTimeline, contentHistory] = await Promise.all([
                readCompleteView(transaction, issues.doc(issue.id).collection('comments')),
                readCompleteView(
                  transaction,
                  db
                    .collection('repositories')
                    .doc(scope.id)
                    .collection('events')
                    .where('issueId', '==', issue.id),
                ),
                readIssueTimeline(transaction, issues.doc(issue.id), scope.id),
                transaction.get(
                  issues
                    .doc(issue.id)
                    .collection('contentRevisions')
                    .orderBy('revision', 'desc')
                    .limit(20),
                ),
              ])
              issue.contentHistory = contentHistory.docs.map(
                (doc) => doc.data() as IssueContentRevision,
              )
              issue.timelineEvents = events.docs
                .flatMap((doc): Array<IssueTimelineEvent> => {
                  const event = doc.data() as RepositoryEvent
                  if (
                    (event.type !== 'issue.assigned' &&
                      event.type !== 'issue.closed' &&
                      event.type !== 'issue.edited') ||
                    event.repositoryId !== scope.id ||
                    event.issueId !== issue.id ||
                    !Number.isFinite(event.occurredAt)
                  )
                    return []
                  const common = {
                    id: doc.id,
                    occurredAt: event.occurredAt,
                    ...(typeof event.actorId === 'string' && event.actorId
                      ? { actorId: event.actorId }
                      : {}),
                  }
                  if (event.type === 'issue.edited')
                    return [
                      {
                        ...common,
                        type: event.type,
                        contentRevision: event.contentRevision,
                        titleChanged: event.titleChanged,
                        bodyChanged: event.bodyChanged,
                      },
                    ]
                  return event.type === 'issue.assigned'
                    ? [{ ...common, type: event.type, recipientId: event.recipientId }]
                    : [{ ...common, type: event.type, reason: event.reason }]
                })
                .concat(localTimeline)
                .sort((a, b) => a.occurredAt - b.occurredAt || a.id.localeCompare(b.id))
              // orderBy 會排除缺少時間的舊資料，改為完整讀取後穩定排序。
              issue.comments = (
                await Promise.all(
                  comments.docs.map(async (doc) => {
                    const createdAt: unknown = doc.get('createdAt')
                    return {
                      id: doc.id,
                      body: doc.get('deleted') ? '' : String(doc.get('body')),
                      version: doc.get('version') ?? 1,
                      ...(typeof doc.get('updatedAt') === 'number'
                        ? { updatedAt: doc.get('updatedAt') }
                        : {}),
                      ...(doc.get('deleted') === true ? { deleted: true } : {}),
                      authorId: doc.get('authorId') ?? '',
                      history: doc.get('deleted')
                        ? []
                        : ((doc.get('history') ?? []) as Array<CommentRevision>),
                      ...(doc.get('deleted') && typeof doc.get('deletedBy') === 'string'
                        ? { deletedBy: doc.get('deletedBy') }
                        : {}),
                      ...(doc.get('moderated') === true ? { moderated: true } : {}),
                      reactions: doc.get('deleted')
                        ? []
                        : await readCommentReactions(transaction, doc.ref, scope.subject),
                      ...(typeof createdAt === 'number' && Number.isFinite(createdAt)
                        ? { createdAt }
                        : {}),
                    }
                  }),
                )
              ).sort(
                (a, b) =>
                  (a.createdAt ?? Number.MAX_SAFE_INTEGER) -
                    (b.createdAt ?? Number.MAX_SAFE_INTEGER) || a.id.localeCompare(b.id),
              )
              issue.participants = listIssueParticipants(issue)
            }
          }
          for (const entry of evidence.docs) {
            const local = results.get(entry.get('issueId'))
            if (!local) continue
            const revisionId = String(entry.get('revisionId'))
            const revision = await fileRevision(atomic, scope.id, revisionId)
            if (revision)
              (local.evidence ??= []).push({
                revisionId,
                fileId: revision.fileId,
                title: revision.title,
                version: revision.version,
              })
          }
          for (const { records, incoming } of [
            { records: inputSource.docs, incoming: false },
            { records: target.docs, incoming: true },
          ]) {
            for (const edge of records) {
              const local = results.get(edge.get(incoming ? 'targetId' : 'sourceId'))
              if (!local) continue
              const remote = await transaction.get(
                issues.doc(edge.get(incoming ? 'sourceId' : 'targetId')),
              )
              const repositoryId = remote.get('repositoryId')
              if (typeof repositoryId !== 'string') continue
              const repository = await repositories.readable(
                repositoryId,
                scope.subject,
                transaction,
              )
              if (repository)
                (local.relations ??= []).push({
                  kind: edge.get('kind'),
                  incoming,
                  ...(remote.get('closeReason') !== undefined && {
                    closeReason: remote.get('closeReason'),
                  }),
                  repositoryId,
                  ownerId: repository.ownerId,
                  number: Number(remote.get('number')),
                  title: String(remote.get('title')),
                })
            }
          }
          return [...results.values()].sort((a, b) => b.number - a.number)
        },
        { readOnly: true },
      )
    },
  }
}

/** Repository-owned Issue capabilities join the caller's attempt. The source still checks
 * visibility, allocates local numbers and stages any publication in that same attempt. */
export function issueCollaboration(issues: (db: Firestore) => ReturnType<typeof firestoreIssues>) {
  function source(scope: TransactionScope) {
    const { db, transaction } = firestoreTransaction(scope)
    return { store: issues(db), transaction }
  }
  return {
    async createRepositoryIssue(
      this: void,
      scope: TransactionScope,
      target: RepositoryScope,
      issueId: string,
      title: string,
      body?: string,
    ) {
      const store = issues(firestoreTransaction(scope).db)
      const { repositoryId: id, ...access } = target
      return Boolean(
        await store.create(scope, { id, ...access }, issueId, title, body ? { body } : {}),
      )
    },
    readIssueSource(this: void, scope: TransactionScope, id: string) {
      const { store, transaction } = source(scope)
      return store.readSource(transaction, id)
    },
    readVisibleIssueSource(this: void, scope: TransactionScope, id: string, subject: string) {
      const { store, transaction } = source(scope)
      return store.readableSource(transaction, id, subject)
    },
    async readVisibleIssueSources(
      this: void,
      scope: TransactionScope,
      input: IssueSourceSelection,
      subject: string,
      projection?: IssueSourceProjection,
    ) {
      return source(scope).store.readableSources(scope, input, subject, projection)
    },
    findRepositoryIssueId(
      this: void,
      scope: TransactionScope,
      repositoryId: string,
      number: number,
    ) {
      const { store, transaction } = source(scope)
      return store.findIssueId(transaction, repositoryId, number)
    },
    listIssueAssignments(this: void, scope: TransactionScope, recipientId: string) {
      const { store, transaction } = source(scope)
      return store.listAssignments(transaction, recipientId)
    },
    findIssueAssignment(
      this: void,
      scope: TransactionScope,
      issueId: string,
      version: number,
      recipientId: string,
    ) {
      const { store, transaction } = source(scope)
      return store.findAssignment(transaction, issueId, version, recipientId)
    },
    readIssueParticipantPage(
      this: void,
      scope: TransactionScope,
      repositoryId: string,
      id: string,
      occurredAt: number,
      revision: number,
      after?: string,
    ) {
      return source(scope).store.participantPage(
        scope,
        repositoryId,
        id,
        occurredAt,
        revision,
        after,
      )
    },
    async prepareAssigneeRemoval(this: void, scope: TransactionScope, subject: string) {
      return source(scope).store.prepareAssigneeRemoval(scope, subject)
    },
  }
}
