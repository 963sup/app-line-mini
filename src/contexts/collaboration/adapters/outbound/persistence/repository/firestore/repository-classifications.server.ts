import { canAdvanceVersion } from '../../../../../../../core/resource/resource-version.core.ts'
import type { ReadableIssueSource } from '../../../../../contracts/repository-public.api.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import { recordIssueTimeline } from './repository-issue-timeline.server.ts'
import type { RepositoryProvider, RepositoryScope } from './repository-main.server.ts'
import type {
  ContentBlock,
  Label,
  ReadLabels,
  ReadMilestones,
  SaveLabel,
  SaveMilestone,
} from '../../../../../contracts/repository-persistence.api.ts'

type LabelRecord = Omit<Label, 'id' | 'assigned'> & { repositoryId: string; deleted: boolean }
type MilestoneRecord = {
  createdBy: string
  createdAt: number
  updatedAt: number
  closedAt: number | null
  repositoryId: string
  number: number
  title: string
  description: string
  dueOn: string | null
  state: 'open' | 'closed' | 'deleted'
  version: number
}

/** Classification owns its assignment changes and records their Issue history atomically. */
export function firestoreClassifications(
  firestoreRepositories: RepositoryProvider,
  db: Firestore,
  scope: RepositoryScope,
) {
  const { repositoryId, subject } = scope
  const repository = firestoreRepositories(db)
  const issues = db.collection('issues')
  const labels = db.collection('labels')
  const labelNames = db.collection('repositoryLabelNames')
  const labelAssignments = db.collection('labelAssignments')
  const milestones = db.collection('milestones')
  const milestoneNumbers = db.collection('milestoneNumbers')
  const issueMilestones = db.collection('issueMilestones')

  async function readAt<T>(transaction: Transaction, query: FirebaseFirestore.Query) {
    const result = await transaction.get(query.where('repositoryId', '==', repositoryId))
    return result.docs.map((doc) => ({ ...(doc.data() as T), id: doc.id }))
  }

  async function writable(transaction: Transaction) {
    const current = await repository.scope(transaction, scope)
    return !!current && !current.archived
  }

  const listLabels: ReadLabels = (target, milestone) =>
    runFirestoreTransaction(
      db,
      async (transaction) => {
        if (!(await repository.scope(transaction, scope, 'read'))) return []
        if (target?.kind === 'discussion') {
          const discussion = await transaction.get(db.collection('discussions').doc(target.id))
          if (
            discussion.get('repositoryId') !== repositoryId ||
            discussion.get('announcementWithdrawnAt') !== undefined
          )
            return []
        }
        const entries = await readAt<LabelRecord>(transaction, labels.where('deleted', '==', false))
        let selected: Set<string> | undefined
        if (milestone) {
          const record = await transaction.get(milestones.doc(milestone))
          if (record.get('repositoryId') !== repositoryId || record.get('state') === 'deleted')
            return []
          const links = await readAt<{ milestoneId: string }>(
            transaction,
            issueMilestones.where('milestoneId', '==', milestone),
          )
          const ids = new Set(links.map((link) => link.id))
          const edges = await readAt<{ labelId: string; targetId: string }>(
            transaction,
            labelAssignments.where('kind', '==', 'issue'),
          )
          selected = new Set(
            edges.filter((edge) => ids.has(edge.targetId)).map((edge) => edge.labelId),
          )
        }

        const assigned = target
          ? await transaction.get(
              labelAssignments.where('targetId', '==', target.id).where('kind', '==', target.kind),
            )
          : undefined
        const active = new Set(
          assigned?.docs
            .filter((edge) => edge.get('repositoryId') === repositoryId)
            .map((edge) => edge.get('labelId')),
        )
        return entries
          .filter((row) => !selected || selected.has(row.id))
          .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))
          .map(({ id, name, color, description, version }) => ({
            id,
            name,
            color,
            description,
            version,
            assigned: active.has(id),
          }))
      },
      { readOnly: true },
    )

  const saveLabel: SaveLabel = (command) =>
    runFirestoreTransaction(db, async (transaction) => {
      if (!(await writable(transaction))) return false
      const reference = labels.doc(command.id)
      const current = (await transaction.get(reference)).data() as LabelRecord | undefined
      if (current && (current.repositoryId !== repositoryId || current.deleted)) return false
      if (command.action === 'assign' || command.action === 'unassign') {
        if (!current) return false
        const { id, kind } = command.target
        const collection = kind === 'issue' ? issues : db.collection('discussions')
        const resource = await transaction.get(collection.doc(id))
        if (
          resource.get('repositoryId') !== repositoryId ||
          (kind === 'discussion' && resource.get('announcementWithdrawnAt') !== undefined)
        )
          return false
        const edge = labelAssignments.doc(stableTupleKey([kind, id, command.id]))
        const prior = await transaction.get(edge)
        if (prior.exists && prior.get('repositoryId') !== repositoryId) return false
        if (command.action === 'assign') {
          if (prior.exists) return true
          transaction.set(edge, { repositoryId, labelId: command.id, targetId: id, kind })
        } else {
          if (!prior.exists) return false
          transaction.delete(edge)
        }
        if (kind === 'issue')
          recordIssueTimeline(transaction, issues.doc(id), repositoryId, subject, {
            type: command.action === 'assign' ? 'issue.labeled' : 'issue.unlabeled',
            labelId: command.id,
            labelName: current.name,
          })
        return true
      }
      if (command.action === 'delete') {
        if (current?.version !== command.version || !canAdvanceVersion(current.version))
          return false
        const edges = await transaction.get(labelAssignments.where('labelId', '==', command.id))
        for (const edge of edges.docs) {
          if (edge.get('repositoryId') !== repositoryId) continue
          if (edge.get('kind') === 'issue')
            recordIssueTimeline(
              transaction,
              issues.doc(String(edge.get('targetId'))),
              repositoryId,
              subject,
              {
                type: 'issue.unlabeled',
                labelId: command.id,
                labelName: current.name,
              },
            )
          transaction.delete(edge.ref)
        }
        transaction.delete(
          labelNames.doc(stableTupleKey([repositoryId, current.name.toLowerCase()])),
        )
        transaction.update(reference, { deleted: true, version: current.version + 1 })
        return true
      }
      if (!('name' in command)) return false
      const { name, color, description, version } = command
      if (command.action === 'create' && current)
        return (
          current.version === 1 &&
          current.name === name &&
          current.color === color &&
          current.description === description
        )
      if (
        command.action === 'edit' &&
        (current?.version !== version || !canAdvanceVersion(current.version))
      )
        return false
      const normalized = name.toLowerCase()
      if (current?.name.toLowerCase() !== normalized) {
        const reserved = labelNames.doc(stableTupleKey([repositoryId, normalized]))
        if ((await transaction.get(reserved)).exists) return false
        if (current)
          transaction.delete(
            labelNames.doc(stableTupleKey([repositoryId, current.name.toLowerCase()])),
          )
        transaction.create(reserved, { labelId: command.id })
      }
      transaction.set(reference, {
        repositoryId,
        name,
        color,
        description,
        version: current ? current.version + 1 : 1,
        deleted: false,
      } satisfies LabelRecord)
      return true
    })

  const listMilestones: ReadMilestones = (issueId) =>
    runFirestoreTransaction(
      db,
      async (transaction) => {
        if (!(await repository.scope(transaction, scope, 'read'))) return []
        const entries = await readAt<MilestoneRecord>(transaction, milestones)
        const links = await readAt<{ milestoneId: string }>(transaction, issueMilestones)
        const { assigned, totals } = await milestoneTotals(transaction, entries, links)
        return entries
          .flatMap(({ repositoryId: source, state, ...row }) =>
            source !== repositoryId || state === 'deleted'
              ? []
              : [
                  {
                    ...row,
                    state,
                    assigned: !!issueId && assigned.get(issueId)?.id === row.id,
                    openIssues: totals.get(row.id)?.openIssues ?? 0,
                    closedIssues: totals.get(row.id)?.closedIssues ?? 0,
                  },
                ],
          )
          .sort((a, b) => a.number - b.number)
      },
      { readOnly: true },
    )

  const saveMilestone: SaveMilestone = (command) =>
    runFirestoreTransaction(db, async (transaction) => {
      if (!(await writable(transaction))) return false
      const reference = milestones.doc(command.id)
      const current = (await transaction.get(reference)).data() as MilestoneRecord | undefined
      if (current && (current.repositoryId !== repositoryId || current.state === 'deleted'))
        return false
      if (command.action === 'assign' || command.action === 'unassign') {
        if (
          !current ||
          (await transaction.get(issues.doc(command.issueId))).get('repositoryId') !== repositoryId
        )
          return false
        const assignment = issueMilestones.doc(command.issueId)
        const prior = await transaction.get(assignment)
        if (prior.exists && prior.get('repositoryId') !== repositoryId) return false
        const previous = prior.get('milestoneId') as string | undefined
        const issue = issues.doc(command.issueId)
        if (command.action === 'unassign') {
          if (previous !== command.id) return false
          transaction.delete(assignment)
          recordIssueTimeline(transaction, issue, repositoryId, subject, {
            type: 'issue.demilestoned',
            milestoneId: command.id,
            milestoneName: current.title,
          })
        } else {
          if (previous !== undefined && previous !== command.id && previous !== command.previousId)
            return false
          if (previous === undefined && command.previousId !== null) return false
          if (previous === command.id) return true
          if (previous !== undefined) {
            const old = await transaction.get(milestones.doc(previous))
            recordIssueTimeline(transaction, issue, repositoryId, subject, {
              type: 'issue.demilestoned',
              milestoneId: previous,
              ...(old.get('repositoryId') === repositoryId && typeof old.get('title') === 'string'
                ? { milestoneName: String(old.get('title')) }
                : {}),
            })
          }
          transaction.set(assignment, { repositoryId, milestoneId: command.id })
          recordIssueTimeline(transaction, issue, repositoryId, subject, {
            type: 'issue.milestoned',
            milestoneId: command.id,
            milestoneName: current.title,
          })
        }
        return true
      }
      if ('title' in command) {
        const { title, description, dueOn, version } = command
        if (command.action === 'create') {
          if (current)
            return (
              current.version === 1 &&
              current.title === title &&
              current.description === description &&
              current.dueOn === dueOn
            )
          const counter = milestoneNumbers.doc(repositoryId)
          const number = Number((await transaction.get(counter)).get('last') ?? 0) + 1
          transaction.set(counter, { last: number })
          const now = Date.now()
          transaction.create(reference, {
            repositoryId,
            createdBy: subject,
            createdAt: now,
            updatedAt: now,
            closedAt: null,
            title,
            description,
            dueOn,
            number,
            version: 1,
            state: 'open',
          } satisfies MilestoneRecord)
        } else {
          if (current?.version !== version || !canAdvanceVersion(version)) return false
          transaction.update(reference, {
            title,
            description,
            dueOn,
            updatedAt: Date.now(),
            version: version + 1,
          })
        }
        return true
      }
      if (
        !('version' in command) ||
        current?.version !== command.version ||
        !canAdvanceVersion(current.version)
      )
        return false
      const state = { close: 'closed', reopen: 'open', delete: 'deleted' }[command.action]
      if (state === current.state) return false
      if (state === 'deleted') {
        const assignments = await transaction.get(
          issueMilestones.where('milestoneId', '==', command.id),
        )
        for (const assignment of assignments.docs) {
          if (assignment.get('repositoryId') !== repositoryId) continue
          recordIssueTimeline(transaction, issues.doc(assignment.id), repositoryId, subject, {
            type: 'issue.demilestoned',
            milestoneId: command.id,
            milestoneName: current.title,
          })
          transaction.delete(assignment.ref)
        }
      }
      const now = Date.now()
      transaction.update(reference, {
        state,
        updatedAt: now,
        closedAt: state === 'closed' ? now : null,
        version: current.version + 1,
      })
      return true
    })

  /** Copy only active labels owned by the destination repository. */
  async function copyInitialLabels(attempt: TransactionScope, ids: Array<string>, issueId: string) {
    const { transaction } = firestoreTransaction(attempt)
    if (!ids.length) return []
    const selected = new Set(ids)
    const live = await readAt<LabelRecord>(transaction, labels.where('deleted', '==', false))
    for (const label of live) {
      if (!selected.has(label.id)) continue
      assignInitialLabel(transaction, issueId, label.id)
      recordIssueTimeline(transaction, issues.doc(issueId), repositoryId, subject, {
        type: 'issue.labeled',
        labelId: label.id,
        labelName: label.name,
      })
    }
    return live
      .filter((row) => selected.has(row.id))
      .map(({ id, name, color, description }) => ({ id, name, color, description }))
  }

  async function copyDiscussionLabels(
    attempt: TransactionScope,
    discussionId: string,
    issueId: string,
  ) {
    const { transaction } = firestoreTransaction(attempt)
    const assigned = await transaction.get(
      labelAssignments.where('targetId', '==', discussionId).where('kind', '==', 'discussion'),
    )
    const ids = assigned.docs
      .filter((edge) => edge.get('repositoryId') === repositoryId)
      .map((edge) => String(edge.get('labelId')))
    return copyInitialLabels(attempt, ids, issueId)
  }

  function assignInitialLabel(transaction: Transaction, issueId: string, labelId: string) {
    transaction.create(labelAssignments.doc(stableTupleKey(['issue', issueId, labelId])), {
      repositoryId,
      labelId,
      targetId: issueId,
      kind: 'issue',
    })
  }

  async function issueFilter(transaction: Transaction, filter: ClassificationFilter) {
    const [active, assigned, definitions, edges] = await Promise.all([
      filter.milestone ? readAt<MilestoneRecord>(transaction, milestones) : [],
      filter.milestone ? readAt<{ milestoneId: string }>(transaction, issueMilestones) : [],
      filter.labels ? readAt<LabelRecord>(transaction, labels) : [],
      filter.labels
        ? readAt<{ labelId: string; kind: string; targetId: string }>(transaction, labelAssignments)
        : [],
    ])
    return classificationMatches(filter, active, assigned, definitions, edges)
  }
  async function milestoneTotals(
    transaction: Transaction,
    records: Array<MilestoneRecord & { id: string }>,
    links: Array<{ id: string; milestoneId: string }>,
    issueId?: string,
    initial?: { issue: string; milestoneId: string },
  ) {
    const byId = new Map(records.map((row) => [row.id, row]))
    if (initial) {
      const previous = links.findIndex((link) => link.id === initial.issue)
      if (previous !== -1) links.splice(previous, 1)
      links.push({ id: initial.issue, milestoneId: initial.milestoneId })
    }
    const assigned = new Map(links.map((row) => [row.id, byId.get(row.milestoneId)]))
    const totals = new Map<string, { openIssues: number; closedIssues: number }>()
    const selected = issueId ? assigned.get(issueId)?.id : undefined
    const targets = links.filter(
      (link) => assigned.get(link.id) && (!issueId || link.milestoneId === selected),
    )
    if (targets.length) {
      const sources = await transaction.getAll(...targets.map((link) => issues.doc(link.id)), {
        fieldMask: ['repositoryId', 'closeReason'],
      })
      for (const source of sources) {
        const record = assigned.get(source.id)
        if (!record || source.get('repositoryId') !== repositoryId) continue
        const total = totals.get(record.id) ?? { openIssues: 0, closedIssues: 0 }
        if (source.get('closeReason') === null) total.openIssues++
        else total.closedIssues++
        totals.set(record.id, total)
      }
    }
    return { assigned, totals }
  }
  // Resolve only active facts from this repository in the authorized Issue snapshot.
  async function issueClassifications(
    transaction: Transaction,
    issueId?: string,
    initial?: { issue: string; milestoneId: string },
  ) {
    const [definitions, edges, records, links] = await Promise.all([
      readAt<LabelRecord>(transaction, labels.where('deleted', '==', false)),
      readAt<{ labelId: string; targetId: string }>(
        transaction,
        (issueId ? labelAssignments.where('targetId', '==', issueId) : labelAssignments).where(
          'kind',
          '==',
          'issue',
        ),
      ),
      readAt<MilestoneRecord>(transaction, milestones),
      readAt<{ milestoneId: string }>(transaction, issueMilestones),
    ])
    const active = new Map(
      definitions.map(({ id, name, color, description }) => [id, { id, name, color, description }]),
    )
    const byIssue = new Map<
      string,
      Array<{ id: string; name: string; color: string; description: string }>
    >()
    for (const { targetId, labelId } of edges) {
      const label = active.get(labelId)
      if (!label) continue
      const group = byIssue.get(targetId) ?? []
      group.push(label)
      byIssue.set(targetId, group)
    }
    const { assigned, totals } = await milestoneTotals(
      transaction,
      records,
      links,
      issueId,
      initial,
    )
    return (id: string) => {
      const record = assigned.get(id)
      return {
        labels: (byIssue.get(id) ?? []).sort((a, b) => a.name.localeCompare(b.name)),
        milestone:
          record && record.state !== 'deleted'
            ? {
                id: record.id,
                createdAt: record.createdAt,
                updatedAt: record.updatedAt,
                closedAt: record.closedAt,
                createdBy: record.createdBy,
                openIssues: totals.get(record.id)?.openIssues ?? 0,
                closedIssues: totals.get(record.id)?.closedIssues ?? 0,
                title: record.title,
                number: record.number,
                description: record.description,
                state: record.state,
                dueOn: record.dueOn,
              }
            : null,
      }
    }
  }
  async function applyIssueClassification(
    transaction: Transaction,
    issueId: string,
    names: Array<string>,
    number?: number | null,
    prior?: ReturnType<Awaited<ReturnType<typeof issueClassifications>>>,
  ) {
    const choices = names.length
      ? await readAt<LabelRecord>(transaction, labels.where('deleted', '==', false))
      : []
    const requested = new Set(names.map((n) => n.toLowerCase()))
    const selected = choices
      .filter((l) => requested.has(l.name.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name))
    if (
      selected.length !== names.length ||
      new Set(selected.map((l) => l.name.toLowerCase())).size !== requested.size
    )
      return
    let milestone = number === undefined ? (prior?.milestone ?? null) : null
    if (number != null) {
      const rows = await readAt<MilestoneRecord>(
        transaction,
        milestones.where('number', '==', number),
      )
      const target = rows.at(0)
      if (!target || rows.length !== 1 || target.state !== 'open') return
      const snapshot = (
        await issueClassifications(transaction, issueId, { issue: issueId, milestoneId: target.id })
      )(issueId).milestone
      if (!snapshot) return
      milestone = prior ? snapshot : { ...snapshot, openIssues: snapshot.openIssues + 1 }
    }
    for (const label of prior?.labels ?? []) {
      if (selected.some((l) => l.id === label.id)) continue
      transaction.delete(labelAssignments.doc(stableTupleKey(['issue', issueId, label.id])))
      recordIssueTimeline(transaction, issues.doc(issueId), repositoryId, subject, {
        type: 'issue.unlabeled',
        labelId: label.id,
        labelName: label.name,
      })
    }
    for (const label of selected) {
      if (prior?.labels.some((l) => l.id === label.id)) continue
      assignInitialLabel(transaction, issueId, label.id)
      recordIssueTimeline(transaction, issues.doc(issueId), repositoryId, subject, {
        type: 'issue.labeled',
        labelId: label.id,
        labelName: label.name,
      })
    }
    if (prior?.milestone && prior.milestone.id !== milestone?.id) {
      if (!milestone) transaction.delete(issueMilestones.doc(issueId))
      recordIssueTimeline(transaction, issues.doc(issueId), repositoryId, subject, {
        type: 'issue.demilestoned',
        milestoneId: prior.milestone.id,
        milestoneName: prior.milestone.title,
      })
    }
    if (milestone && milestone.id !== prior?.milestone?.id) {
      const ref = issueMilestones.doc(issueId)
      const link = { repositoryId, milestoneId: milestone.id }
      if (prior?.milestone) transaction.update(ref, link)
      else transaction.create(ref, link)
      recordIssueTimeline(transaction, issues.doc(issueId), repositoryId, subject, {
        type: 'issue.milestoned',
        milestoneId: milestone.id,
        milestoneName: milestone.title,
      })
    }
    return {
      labels: selected.map(({ id, name, color, description }) => ({
        id,
        name,
        color,
        description,
      })),
      milestone,
    }
  }
  return {
    applyIssueClassification,
    issueClassifications,
    issueFilter,
    copyInitialLabels,
    listLabels,
    saveLabel,
    listMilestones,
    saveMilestone,
    copyDiscussionLabels,
  }
}

/** Current open Milestone deadline for an authorized recipient, in the caller's transaction. */
export async function readMilestoneDeadline(
  provider: RepositoryProvider,
  scope: TransactionScope,
  subject: string,
  repositoryId: string,
  milestoneId: string,
) {
  const { db, transaction } = firestoreTransaction(scope)
  const repo = await provider(db).readable(repositoryId, subject, transaction)
  if (!repo || repo.archived) return
  const snapshot = await transaction.get(db.collection('milestones').doc(milestoneId))
  const row = snapshot.data() as MilestoneRecord | undefined
  if (!row || row.repositoryId !== repositoryId || row.state !== 'open' || !row.dueOn) return
  return {
    identity: JSON.stringify([repo.ownerId, repo.ownerGeneration, snapshot.createTime?.toMillis()]),
    ownerId: repo.ownerId,
    title: row.title,
    dueOn: row.dueOn,
    number: row.number,
  }
}

/** Resolve only the batch label for each already-authorized issue, in the caller's snapshot.
 * A removed edge or a deleted/foreign label leaves the item unplaced. */
export async function readWorkPositions(
  db: Firestore,
  tx: Transaction,
  visible: Map<string, ReadableIssueSource>,
  origins: ReadonlyMap<string, NonNullable<ContentBlock['copyOrigin']>>,
) {
  if (!origins.size) return
  const pairs = [...origins]
  const ids = [...new Set(pairs.map(([, origin]) => origin.labelId))]
  const docs = await tx.getAll(
    ...ids.map((id) => db.collection('labels').doc(id)),
    ...pairs.map(([issueId, origin]) =>
      db.collection('labelAssignments').doc(stableTupleKey(['issue', issueId, origin.labelId])),
    ),
  )
  const labels = new Map(docs.slice(0, ids.length).map((doc) => [doc.id, doc]))
  for (const [i, [id, { templateKey, labelId }]] of pairs.entries()) {
    const issue = visible.get(id)
    const label = labels.get(labelId)
    const edge = docs[ids.length + i]
    if (
      !issue ||
      !label ||
      label.get('deleted') !== false ||
      label.get('repositoryId') !== issue.repositoryId ||
      edge.get('repositoryId') !== issue.repositoryId ||
      edge.get('kind') !== 'issue' ||
      edge.get('targetId') !== id ||
      edge.get('labelId') !== labelId
    )
      continue
    issue.workPosition = { templateKey, labelId, labelName: String(label.get('name')) }
  }
}

type ClassificationFilter = { milestone?: string; labels?: Array<string> }
/** Only assignments and definitions from the same authorized repository snapshot participate. */
export function classificationMatches(
  filter: ClassificationFilter,
  milestones: Array<Pick<MilestoneRecord, 'state' | 'number'> & { id: string }>,
  assigned: Array<{ id: string; milestoneId: string }>,
  labels: Array<Pick<LabelRecord, 'deleted' | 'name'> & { id: string }>,
  edges: Array<{ targetId: string; kind: string; labelId: string }>,
) {
  const numbers = new Map(
    milestones.filter((row) => row.state !== 'deleted').map((row) => [row.id, row.number]),
  )
  const milestonesByIssue = new Map(assigned.map((row) => [row.id, numbers.get(row.milestoneId)]))
  const names = new Map(
    labels.filter((row) => !row.deleted).map((row) => [row.id, row.name.toLowerCase()]),
  )
  const tags = new Map<string, Set<string>>()
  for (const edge of edges) {
    const name = names.get(edge.labelId)
    if (!name || edge.kind !== 'issue') continue
    const values = tags.get(edge.targetId) ?? new Set<string>()
    values.add(name)
    tags.set(edge.targetId, values)
  }
  return (id: string) => {
    const number = milestonesByIssue.get(id)
    if (filter.milestone === 'none' && number !== undefined) return false
    if (filter.milestone === '*' && number === undefined) return false
    if (
      filter.milestone &&
      filter.milestone !== 'none' &&
      filter.milestone !== '*' &&
      Number(filter.milestone) !== number
    )
      return false
    return filter.labels?.every((name) => tags.get(id)?.has(name.toLowerCase())) ?? true
  }
}
