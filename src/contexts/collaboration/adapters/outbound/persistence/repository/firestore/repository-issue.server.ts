import type { AccountExists, ReadableMentions } from './repository-readable-mentions.server.ts'
import { issueGraphLimits } from '../../../../../contracts/repository-public.api.ts'
import { prepareInitialParent } from './repository-relations.server.ts'
import { readWorkPositions } from './repository-classifications.server.ts'
import { versionReader } from './repository-version-control.server.ts'
import { readCommentParticipantPage } from './repository-comment-participants.server.ts'
import { readCompleteView } from '../../../../../../../infrastructure/persistence/firestore/firestore-read-complete-view.server.ts'
import type { firestoreClassifications as ImportedFirestoreClassifications } from './repository-classifications.server.ts'
import { readSnapshots } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-query-documents.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import type { RepositoryProvider, RepositoryScope } from './repository-main.server.ts'
import {
  acceptIssueChange,
  canChangeIssue,
  canEditIssueContent,
  canReactToIssueComment,
  changeIssueComment,
  issueCommentAccess,
  issueCommentActivity,
  issueCreatedEvent,
  issueCreationAccess,
  issueCreationIdentity,
  listIssueParticipants,
  matchesIssueTarget,
  nextWorkNumber,
  planIssueChange,
  planIssueComment,
  planIssueCreation,
  releaseIssueAssignments,
  resolveIssueCreationBlock,
  retainCommentHistory,
} from '../../../../../contracts/repository-persistence.api.ts'
import type {
  CommentRevision,
  ContentBlock,
  IssueChange,
  IssueContentPatch,
  IssueEditFacts,
  IssueEditTarget,
  ManageIssue,
} from '../../../../../contracts/repository-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type {
  Issue,
  IssueAssignment,
  IssueContentRevision,
  IssueSource,
  IssueSourceProjection,
  IssueSourceSelection,
  IssueTimelineEvent,
  ReadableIssueSource,
  RepositoryEvent,
  RepositoryEventBus,
} from '../../../../../contracts/repository-public.api.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import {
  readCommentReactions,
  writeCommentReaction,
} from './repository-comment-reactions.server.ts'
import { readIssueTimeline, recordIssueTimeline } from './repository-issue-timeline.server.ts'

/** Read the exact file and immutable revision in the authorized Issue snapshot. */
type PinnedRevisionProvider = (
  scope: TransactionScope,
  repositoryId: string,
  fileId: string,
  revisionId: string,
) => Promise<{ fileId: string; title: string; version: number } | undefined>
type ClassificationProvider = (
  db: Firestore,
  scope: RepositoryScope,
) => Pick<
  ReturnType<typeof ImportedFirestoreClassifications>,
  | 'applyIssueClassification'
  | 'copyDiscussionLabels'
  | 'copyInitialLabels'
  | 'issueFilter'
  | 'issueClassifications'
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
  | 'classification'
  | 'repositoryArchived'
  | 'commentCount'
  | 'contentHistory'
  | 'canEditContent'
> & { createIntentHash?: string; copyOrigin?: ContentBlock['copyOrigin'] }
const createIntentHash = (title: string, content: Parameters<typeof issueCreationIdentity>[1]) =>
  stableTupleKey(issueCreationIdentity(title, content))

export function firestoreIssues(
  firestoreRepositories: RepositoryProvider,
  accountUserExists: AccountExists,
  pinnedRevision: PinnedRevisionProvider,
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
    const changes = releaseIssueAssignments(
      assigned.docs.map((doc) => doc.get('version') as number),
    )
    if (!changes) return
    return {
      apply() {
        const { transaction } = firestoreTransaction(scope)
        for (const notice of notices.docs) transaction.delete(notice.ref)
        for (const [index, issue] of assigned.docs.entries())
          transaction.update(issue.ref, changes[index])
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

  async function issueFacts(
    transaction: Transaction,
    id: string,
    scope: RepositoryScope,
    repositoryArchived: boolean,
  ) {
    const [classify, comments] = await Promise.all([
      firestoreClassifications(db, scope).issueClassifications(transaction, id),
      readCompleteView(
        transaction,
        issues.doc(id).collection('comments').select('deleted', 'moderated'),
      ),
    ])
    return {
      classification: classify(id),
      repositoryArchived,
      commentCount: comments.docs.filter((row) => !row.get('deleted') && !row.get('moderated'))
        .length,
    }
  }

  async function create(
    atomic: TransactionScope,
    scope: Scope,
    id: string,
    title: string,
    content: Parameters<typeof issueCreationIdentity>[1] = {},
    bus = defaultEvents,
  ) {
    const { db: activeDb, transaction } = firestoreTransaction(atomic)
    if (activeDb !== db) throw Error('交易範圍與資料庫不一致')
    const repository = await readableScope(transaction, scope, issueCreationAccess(content))
    if (!repository) return undefined
    const reference = issues.doc(id)
    const counter = counts.doc(scope.id)
    const [snapshot, numbered] = await readSnapshots(transaction, [reference, counter])
    const current = snapshot.data() as IssueDocument | undefined
    const plan = planIssueCreation(
      current,
      { repositoryId: scope.id, id, actorId: scope.subject, archived: repository.archived },
      title,
      content,
      createIntentHash(title, content),
    )
    if (!plan) return
    if (plan.kind === 'replay') {
      const facts = await issueFacts(
        transaction,
        id,
        { ...scope, repositoryId: scope.id },
        repository.archived,
      )
      if (!plan.eventId) return { ...plan.result(), ...facts }
      const eventRef = db
        .collection('repositories')
        .doc(scope.id)
        .collection('events')
        .doc(plan.eventId)
      const event = (await transaction.get(eventRef)).data() as RepositoryEvent | undefined
      return { ...plan.result(event), ...facts }
    }
    if (repository.features?.issues === false) return
    // Only the first accepted allocation needs the bounded snapshot of earlier pulls.
    const existingPulls =
      numbered.get('shared') === true
        ? []
        : ((await transaction.get(db.collection('repositoryVersionControls').doc(scope.id))).get(
            'pulls',
          ) ?? [])
    const number = nextWorkNumber(
      numbered.exists ? numbered.get('last') : 0,
      existingPulls.map((pull: { request: { number: number } }) => pull.request.number),
    )
    if (number === undefined) return
    const now = Date.now()
    const mentionedUserIds = await readableMentions(atomic, scope.id, content.body, scope.subject)
    const { issue: initial, event } = plan.prepare(number, now, mentionedUserIds)
    const issue: IssueDocument = initial
    let assignmentEvent
    if (content.initialAssigneeId) {
      const recipient = content.initialAssigneeId
      const assignmentPlan = planIssueChange(
        initial,
        { repositoryId: scope.id, issueId: id, actorId: scope.subject },
        initial.version,
        { action: 'assign', assigneeId: recipient },
      )
      if (!assignmentPlan) return
      const exists = await accountUserExists(atomic, recipient)
      const readable = exists && !!(await repositories.readable(scope.id, recipient, transaction))
      const accepted = acceptIssueChange(
        assignmentPlan,
        { id: recipient, exists, readable },
        now,
        now,
        stableTupleKey,
      )
      if (accepted?.published?.type !== 'issue.assigned') return
      assignmentEvent = accepted.published
      Object.assign(issue, accepted.patch)
    }
    const attach = content.parentIssueId
      ? await prepareInitialParent(db, transaction, scope.id, content.parentIssueId, id)
      : undefined
    if (content.parentIssueId && !attach) return
    let classification: NonNullable<Issue['classification']> = { labels: [], milestone: null }
    if (content.initialLabels || content.initialMilestone) {
      if (content.sourceBlock || content.sourceDiscussionId) return
      const selected = await firestoreClassifications(db, {
        ...scope,
        repositoryId: scope.id,
      }).applyIssueClassification(
        transaction,
        id,
        content.initialLabels ?? [],
        content.initialMilestone,
      )
      if (!selected) return
      classification = selected
    }
    let copied: NonNullable<Issue['classification']>['labels'] = []
    if (content.sourceBlock) {
      const state = await versionReader(db, repositories, transaction).state(scope.id)
      const resolved = resolveIssueCreationBlock(scope.id, content, state)
      if (!resolved) return
      if (resolved.copyOrigin) issue.copyOrigin = resolved.copyOrigin
      copied = await firestoreClassifications(db, {
        ...scope,
        repositoryId: scope.id,
      }).copyInitialLabels(atomic, resolved.labelIds, id)
    }
    if (content.sourceDiscussionId)
      copied = await firestoreClassifications(db, {
        ...scope,
        repositoryId: scope.id,
      }).copyDiscussionLabels(atomic, content.sourceDiscussionId, id)
    attach?.()
    transaction.create(reference, issue)
    transaction.set(counter, { last: number, shared: true })
    bus.publish(atomic, event)
    if (assignmentEvent) {
      transaction.create(assignments.doc(assignmentEvent.id), assignmentEvent)
      bus.publish(atomic, assignmentEvent)
    }
    return {
      id,
      ...issue,
      classification: copied.length ? { labels: copied, milestone: null } : classification,
      commentCount: 0,
      repositoryArchived: repository.archived,
    }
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
      const repository = await readableScope(
        transaction,
        scope,
        command.action === 'classify' ? 'write' : 'triage',
      )
      if (!repository || !canChangeIssue(repository)) return
      const reference = issues.doc(id)
      const current = (await transaction.get(reference)).data() as IssueDocument | undefined
      if (!current) return
      const plan = planIssueChange(
        current,
        {
          repositoryId: scope.id,
          issueId: id,
          actorId: scope.subject,
          expectedNumber,
        },
        version,
        command,
      )
      if (!plan) return
      if (command.action === 'close' && command.duplicateIssueId !== undefined) {
        const duplicate = command.duplicateIssueId
        if (
          command.reason !== 'duplicate' ||
          !duplicate ||
          duplicate === id ||
          duplicate.includes('/')
        )
          return
        const original = await transaction.get(issues.doc(duplicate))
        if (
          original.get('repositoryId') !== scope.id ||
          original.get('closeReason') === 'duplicate'
        )
          return
      }
      const observedAt = Date.now()
      const { recipient } = plan
      let candidate
      if (recipient !== null) {
        const exists = await accountUserExists(atomic, recipient)
        candidate = {
          id: recipient,
          exists,
          readable: exists && !!(await repositories.readable(scope.id, recipient, transaction)),
        }
      }
      const occurredAt = plan.needsOccurrenceTime ? Date.now() : observedAt
      const accepted = acceptIssueChange(plan, candidate, observedAt, occurredAt, stableTupleKey)
      if (!accepted) return
      const { patch, timeline, published } = accepted
      const next: IssueDocument = {
        ...current,
        ...patch,
        ...(command.action === 'close'
          ? { closedAt: occurredAt, duplicateIssueId: command.duplicateIssueId ?? null }
          : command.action === 'reopen'
            ? { closedAt: null, duplicateIssueId: null }
            : {}),
      }
      const facts = await issueFacts(
        transaction,
        id,
        { ...scope, repositoryId: scope.id },
        repository.archived,
      )
      if (command.action === 'classify') {
        const selected = await firestoreClassifications(db, {
          ...scope,
          repositoryId: scope.id,
        }).applyIssueClassification(
          transaction,
          id,
          command.labels ?? facts.classification.labels.map((l) => l.name),
          command.milestone,
          facts.classification,
        )
        if (!selected) return
        facts.classification = selected
      }
      // The snapshot precedes the write. Include this transition in its returned milestone totals.
      const milestone = facts.classification.milestone
      if (milestone && (current.closeReason === null) !== (next.closeReason === null)) {
        const delta = next.closeReason === null ? 1 : -1
        milestone.openIssues += delta
        milestone.closedIssues -= delta
      }
      if (published?.type === 'issue.assigned')
        transaction.create(assignments.doc(published.id), published)
      if (timeline) recordIssueTimeline(transaction, reference, scope.id, scope.subject, timeline)
      if (published) bus.publish(atomic, published)
      transaction.set(reference, next)
      return { issue: { id, ...next, ...facts }, published }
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
      if (!current || !matchesIssueTarget(current, target.repositoryId, target.issueNumber))
        return undefined
      return {
        issue: {
          ...current,
          id,
          ...(await issueFacts(
            transaction,
            id,
            {
              repositoryId: target.repositoryId,
              subject: target.subject,
              ownerId: target.ownerId,
              ownerVersion: null,
            },
            access.archived,
          )),
        },
        canWrite: access.writeRole,
        archived: access.archived,
      }
    },
    editMentions(
      this: void,
      scope: TransactionScope,
      repositoryId: string,
      body: string,
      subject: string,
    ) {
      return readableMentions(scope, repositoryId, body, subject)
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
            const revision = await pinnedRevision(
              scope,
              issue.repositoryId,
              proof.get('fileId'),
              revisionId,
            )
            if (revision)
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
            if (!canChangeIssue(repository)) return undefined
            const issue = issues.doc(id)
            const comment = issue
              .collection('comments')
              .doc(stableTupleKey([scope.subject, requestId]))
            const [inputSource, prior] = await readSnapshots(transaction, [issue, comment])
            const current = inputSource.data() as IssueDocument | undefined
            if (!current || !matchesIssueTarget(current, scope.id, expectedNumber)) return undefined
            const plan = planIssueComment(
              current,
              id,
              scope.subject,
              body,
              stableTupleKey([body]),
              prior.exists
                ? {
                    deleted: prior.get('deleted'),
                    createBodyHash: prior.get('createBodyHash'),
                  }
                : undefined,
            )
            if (!plan) return
            if (plan.kind === 'replay') {
              if (prior.get('moderated')) return
              return {
                issue: {
                  ...current,
                  id,
                  comments: [
                    {
                      id: comment.id,
                      authorId: scope.subject,
                      body: String(prior.get('body')),
                      createdAt: prior.get('createdAt'),
                      updatedAt: prior.get('updatedAt'),
                    },
                  ],
                },
              }
            }
            const now = Date.now()
            const mentions = await readableMentions(atomic, scope.id, body, scope.subject)
            const { comment: record, activity, event } = plan.prepare(now, mentions)
            transaction.create(comment, record)
            bus.publish(atomic, event)
            transaction.update(issue, activity)
            return {
              issue: {
                ...current,
                ...activity,
                id,
                comments: [
                  {
                    id: comment.id,
                    authorId: scope.subject,
                    body: record.body,
                    createdAt: record.createdAt,
                  },
                ],
              },
              event,
            }
          })
          if (committed?.event) await bus.dispatch(committed.event)
          return committed?.issue
        },
        reactToComment: (id, command) =>
          runFirestoreTransaction(db, async (transaction) => {
            const repository = await readableScope(transaction, scope, 'read')
            if (!canChangeIssue(repository)) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(command.commentId)
            const [inputSource, record] = await readSnapshots(transaction, [issue, comment])
            const current = inputSource.data() as IssueDocument | undefined
            if (
              !record.exists ||
              !current ||
              !matchesIssueTarget(current, scope.id, expectedNumber) ||
              !canReactToIssueComment({ deleted: record.get('deleted') })
            )
              return undefined
            return (await writeCommentReaction(transaction, comment, scope.subject, command))
              ? { ...current, id }
              : undefined
          }),
        reviseComment: (id, command) =>
          runFirestoreTransaction(db, async (transaction, atomic) => {
            const required = issueCommentAccess(command)
            const repository = await readableScope(transaction, scope, required)
            if (!canChangeIssue(repository)) return undefined
            const issue = issues.doc(id)
            const comment = issue.collection('comments').doc(command.commentId)
            const [inputSource, record] = await readSnapshots(transaction, [issue, comment])
            const current = inputSource.data() as IssueDocument | undefined
            if (
              !record.exists ||
              !current ||
              !matchesIssueTarget(current, scope.id, expectedNumber)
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
              required === 'write',
            )
            if (!revision) return undefined
            const now = Date.now()
            const mentions = await readableMentions(atomic, scope.id, revision.body, scope.subject)
            const activity = issueCommentActivity(current, now, mentions)
            // Preserve actual previous revisions on live comments; removal clears all retained text.
            transaction.update(comment, {
              ...revision,
              history: retainCommentHistory(
                (record.get('history') ?? []) as Array<CommentRevision>,
                { version: record.get('version'), body: String(record.get('body')) },
                scope.subject,
                now,
                revision.deleted === true,
              ),
              updatedAt: now,
              mentionedUserIds: mentions,
            })
            transaction.update(issue, activity)
            return { ...current, ...activity, id }
          }),
        create: async (requestId, title, body, sourceBlock, metadata) => {
          const created = await runFirestoreTransaction(db, (_, atomic) =>
            create(
              atomic,
              scope,
              stableTupleKey([scope.id, scope.subject, requestId]),
              title,
              { ...metadata, ...(body ? { body } : {}), ...(sourceBlock ? { sourceBlock } : {}) },
              bus,
            ),
          )
          if (created?.createdAt !== undefined)
            await bus.dispatch(
              issueCreatedEvent(
                scope.id,
                created.id,
                created.number,
                scope.subject,
                created.createdAt,
                [],
              ),
            )
          return created
        },
        change: (id, version, command) => change(bus, scope, id, version, command, expectedNumber),
      }
    },
    list(
      scope: Scope,
      detailNumber?: number,
      classification?: Parameters<ReturnType<ClassificationProvider>['issueFilter']>[1] & {
        counts?: boolean
      },
    ) {
      return runFirestoreTransaction(
        db,
        async (transaction, atomic) => {
          const currentRepository = await readableScope(transaction, scope, 'read')
          if (!currentRepository) return []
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
          // This private projection is assembled from multiple query batches before publication.
          type IssueProjection = { -readonly [K in keyof Issue]: Issue[K] }
          const results = new Map(
            snapshots.docs.map((doc): [string, IssueProjection] => [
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
                        ...(event.metadataChanged && { metadataChanged: true }),
                      },
                    ]
                  return event.type === 'issue.assigned'
                    ? [{ ...common, type: event.type, recipientId: event.recipientId }]
                    : [{ ...common, type: event.type, reason: event.reason }]
                })
                .concat(localTimeline)
                .sort((a, b) => a.occurredAt - b.occurredAt || a.id.localeCompare(b.id))
              issue.comments = (
                await Promise.all(
                  comments.docs.map(async (doc) => {
                    const createdAt: unknown = doc.get('createdAt')
                    if (
                      typeof createdAt !== 'number' ||
                      !Number.isFinite(createdAt) ||
                      !Number.isSafeInteger(doc.get('version')) ||
                      !doc.get('authorId')
                    )
                      throw Error('Invalid stored comment')
                    return {
                      id: doc.id,
                      body: doc.get('deleted') ? '' : String(doc.get('body')),
                      version: doc.get('version'),
                      ...(typeof doc.get('updatedAt') === 'number'
                        ? { updatedAt: doc.get('updatedAt') }
                        : {}),
                      ...(doc.get('deleted') === true ? { deleted: true } : {}),
                      authorId: doc.get('authorId'),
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
                      createdAt,
                    }
                  }),
                )
              ).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
              issue.participants = listIssueParticipants(issue)
            }
          }
          for (const entry of evidence.docs) {
            const local = results.get(entry.get('issueId'))
            if (!local) continue
            const revisionId = String(entry.get('revisionId'))
            const revision = await pinnedRevision(atomic, scope.id, entry.get('fileId'), revisionId)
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
          if (classification?.milestone || classification?.labels) {
            const matches = await firestoreClassifications(db, {
              ...scope,
              repositoryId: scope.id,
            }).issueFilter(transaction, classification)
            for (const id of results.keys()) if (!matches(id)) results.delete(id)
          }
          if (classification?.counts || detailNumber !== undefined) {
            const facts = await firestoreClassifications(db, {
              ...scope,
              repositoryId: scope.id,
            }).issueClassifications(transaction, detailId)
            for (const row of results.values()) {
              row.classification = facts(row.id)
              row.repositoryArchived = currentRepository.archived
            }
          }
          if (classification?.counts) {
            for (const row of results.values()) {
              const docs = await readCompleteView(
                transaction,
                issues.doc(row.id).collection('comments').select('deleted', 'moderated'),
              )
              row.commentCount = docs.docs.filter(
                (x) => !x.get('deleted') && !x.get('moderated'),
              ).length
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
