import { executeJobs } from './repository-actions-jobs.service.ts'
import { executionPolicy, queueExecution } from './repository-actions-execution.aggregate.ts'
import type { Execution } from './repository-actions-execution.aggregate.ts'
import type { WorkflowRunNumber } from './repository-actions-run.vo.ts'
import { nextUtcHourOfDay } from '../../../core/time/time-calendar-day.core.ts'
import { snapshotDefinition, snapshotWorkflow } from './repository-actions-automations.service.ts'
import type { snapshotTriggers } from './repository-actions-automations.service.ts'
import { reachableCommits } from './repository-version-control-commit.entity.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'

export { snapshotWorkflow }
export type Inventory = Readonly<{ commitId: string; documents: number; characters: number }>
/** A repository Owner's explicit grant for the fixed snapshot workflow. */
export type WorkflowTriggerConfiguration = Readonly<{
  version: number
  actorId: string
  ownerId: string
  ownerGeneration: number
  configuredAt: number
  daily: boolean
  issueClosed: boolean
  nextAt: number | null
}>

/** Match the existing daily UTC 03:00 host cadence; do not promise sub-day precision. */
export function nextWorkflowDay(after: number): number {
  return nextUtcHourOfDay(after, 3)
}

export type AutomaticWorkflowTrigger =
  | { type: 'schedule'; occurredAt: number; configurationVersion: number }
  | {
      type: 'issue.closed'
      occurredAt: number
      configurationVersion: number
      sourceEventId: string
      sourceActorId: string
    }

type WorkflowTrigger = (typeof snapshotTriggers)[number]
export type ManualRun = Execution<Inventory> &
  Readonly<{
    workflow: typeof snapshotWorkflow
    workflowVersion: typeof snapshotDefinition.version
    trigger: Readonly<{
      type: WorkflowTrigger
      configurationVersion?: number
      sourceEventId?: string
      sourceActorId?: string
      id: string
      repositoryId: string
      actorId: string
      occurredAt: number
      ref: string
      commitId: string
    }>
    ownerId: string
    ownerGeneration: number
  }>
/** A workflow's durable configuration, attempts, and receipts belong to the same ownership era. */
type WorkflowOwner = Pick<ManualRun, 'ownerId' | 'ownerGeneration'>
export function matchesWorkflowOwner(record: WorkflowOwner, owner: WorkflowOwner) {
  return record.ownerId === owner.ownerId && record.ownerGeneration === owner.ownerGeneration
}
export function queueRun(input: {
  runNumber: WorkflowRunNumber | undefined
  id: string
  repositoryId: string
  actorId: string
  at: number
  ref: string
  commitId: string
  ownerId: string
  ownerGeneration: number
  automatic?: AutomaticWorkflowTrigger
}): ManualRun | undefined {
  const execution = queueExecution(
    snapshotDefinition,
    input.automatic?.type ?? 'workflow_dispatch',
    input,
  )
  if (!execution) return
  return {
    ...execution,
    trigger: {
      type: 'workflow_dispatch',
      id: input.id,
      repositoryId: input.repositoryId,
      actorId: input.actorId,
      occurredAt: input.at,
      ref: input.ref,
      commitId: input.commitId,
      ...input.automatic,
    },
    ownerId: input.ownerId,
    ownerGeneration: input.ownerGeneration,
  }
}
export const {
  transition: transitionRun,
  finishRun,
  retryRun,
} = executionPolicy<Inventory, ManualRun>(snapshotDefinition)
/** Compute only pure, pinned inventory steps. No remote effects may run in this transaction. */
export function inventoryOutcome(commits: ReadonlyArray<Commit> | undefined, run: ManualRun) {
  const attempt = run.attempts.at(-1)
  if (!attempt || attempt.status !== 'in_progress' || attempt.startedAt === undefined) return
  const previous = run.attempts.at(-2)
  if (attempt.failedOnly && (!previous?.jobs || previous.conclusion !== 'failure')) return
  const startedAt = attempt.startedAt
  const id = run.trigger.commitId
  const map = new Map(commits?.map((c) => [c.id, c]))
  const commit = map.get(id)
  const jobs = executeJobs(
    snapshotDefinition.jobs,
    attempt.number,
    (_, step) => {
      if (!commit || !commits) return
      switch (step) {
        case 'unique-revisions':
          return map.size === commits.length ? 1 : undefined
        case 'verify-ancestry':
          return reachableCommits(map, commit.rootRepositoryId, id) ? 1 : undefined
        case 'check-documents':
          return commit.snapshot.every((e) => e.kind === 'data') ? 1 : undefined
        case 'count-documents':
          return commit.snapshot.length
        case 'count-characters':
          return commit.snapshot.reduce(
            (n, e) => (e.kind === 'data' ? n + e.content.length : Number.NaN),
            0,
          )
      }
    },
    attempt.failedOnly ? previous?.jobs : undefined,
  )
  if (!jobs) return
  if (jobs.some((job) => job.conclusion === 'failure'))
    return {
      conclusion: 'failure' as const,
      startedAt,
      jobs,
      log: 'Pinned snapshot is missing or invalid',
    }
  const totals = jobs.find((job) => job.id === 'inventory')
  const documents = totals?.steps.find((step) => step.id === 'count-documents')?.output
  const characters = totals?.steps.find((step) => step.id === 'count-characters')?.output
  if (documents === undefined || characters === undefined) return
  return {
    conclusion: 'success' as const,
    startedAt,
    jobs,
    artifact: { commitId: id, documents, characters },
  }
}
