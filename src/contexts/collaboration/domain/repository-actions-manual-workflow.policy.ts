import { validRunHistory, workflowVersion } from './repository-actions-run.vo.ts'
import type {
  WorkflowConclusion,
  WorkflowRunAttempt,
  WorkflowRunNumber,
  WorkflowRunStatus,
  WorkflowVersion,
} from './repository-actions-run.vo.ts'
import { nextUtcHourOfDay } from '../../../core/time/time-calendar-day.core.ts'
import { attemptTiming, isAttemptTime } from './repository-actions-attempt-timing.vo.ts'
import { snapshotWorkflow } from './repository-actions-automations.service.ts'
import type { snapshotTriggers } from './repository-actions-automations.service.ts'
import { reachableCommits } from './repository-version-control-commit.entity.ts'
import type { Commit } from './repository-version-control-commit.entity.ts'

export { snapshotWorkflow }
export type Inventory = Readonly<{ commitId: string; documents: number; characters: number }>
type WorkflowAttempt = Readonly<{
  number: WorkflowRunAttempt
  actorId: string
  queuedAt: number
  status: WorkflowRunStatus
  conclusion?: WorkflowConclusion
  startedAt?: number
  completedAt?: number
  debugLogging?: boolean
  log?: string
  artifact?: Inventory
}>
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
export type ManualRun = Readonly<{
  workflow: typeof snapshotWorkflow
  workflowVersion: WorkflowVersion
  runNumber: WorkflowRunNumber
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
  attempts: ReadonlyArray<WorkflowAttempt>
  conclusion: WorkflowConclusion | null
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
  if (
    !input.runNumber ||
    !Number.isSafeInteger(input.runNumber) ||
    input.runNumber < 1 ||
    !isAttemptTime(input.at)
  )
    return
  return {
    workflow: snapshotWorkflow,
    workflowVersion,
    runNumber: input.runNumber,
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
    attempts: [{ number: 1, actorId: input.actorId, queuedAt: input.at, status: 'queued' }],
    conclusion: null,
  }
}
export function retryRun(
  run: ManualRun,
  actorId: string,
  at: number,
  debugLogging = false,
): ManualRun | undefined {
  if (!validRunHistory(run)) return
  const previous = run.attempts.at(-1)
  if (
    !previous ||
    previous.status !== 'completed' ||
    run.attempts.length >= 10 ||
    !isAttemptTime(at) ||
    !isAttemptTime(previous.completedAt ?? previous.queuedAt) ||
    at < (previous.completedAt ?? previous.queuedAt)
  )
    return
  return {
    ...run,
    attempts: [
      ...run.attempts,
      {
        number: previous.number + 1,
        ...(debugLogging ? { debugLogging } : {}),
        actorId,
        queuedAt: at,
        status: 'queued',
      },
    ],
    conclusion: null,
  }
}
export function finishRun(
  run: ManualRun,
  expectedAttempt: number,
  at: number,
  outcome:
    | { conclusion: 'success'; startedAt: number; artifact: Inventory }
    | { conclusion: 'failure' | 'cancelled'; startedAt?: number; log: string },
): ManualRun | undefined {
  if (!validRunHistory(run)) return
  const previous = run.attempts.at(-1)
  if (
    !previous ||
    previous.status !== 'queued' ||
    previous.number !== expectedAttempt ||
    !isAttemptTime(previous.queuedAt) ||
    !isAttemptTime(at) ||
    at < previous.queuedAt
  )
    return
  const timing = attemptTiming(previous.queuedAt, outcome.startedAt, at)
  if (outcome.startedAt !== undefined && timing?.processingMs === undefined) return
  const summary = outcome.conclusion === 'success' ? 'Snapshot inventory completed' : outcome.log
  const log =
    previous.debugLogging && timing
      ? summary +
        '\nAttempt ' +
        previous.number +
        ', queued ' +
        timing.queueMs +
        ' ms, processing ' +
        timing.processingMs +
        ' ms'
      : summary
  const attempt: WorkflowAttempt = {
    ...previous,
    status: 'completed',
    conclusion: outcome.conclusion,
    completedAt: at,
    ...(outcome.startedAt === undefined ? {} : { startedAt: outcome.startedAt }),
    log,
    ...(outcome.conclusion === 'success' ? { artifact: outcome.artifact } : {}),
  }
  return {
    ...run,
    attempts: [...run.attempts.slice(0, -1), attempt],
    conclusion: outcome.conclusion,
  }
}
/** Scheduled and queued executions report the same outcome for the same pinned snapshot. */
export function inventoryOutcome(
  commits: ReadonlyArray<Commit> | undefined,
  id: string,
  startedAt: number,
) {
  const artifact = commits && inventorySnapshot(commits, id)
  return artifact
    ? { conclusion: 'success' as const, startedAt, artifact }
    : { conclusion: 'failure' as const, startedAt, log: 'Pinned snapshot is missing or invalid' }
}

/** The only public workflow reads a pinned immutable snapshot and produces real inventory data. */
function inventorySnapshot(commits: ReadonlyArray<Commit>, id: string): Inventory | undefined {
  const map = new Map(commits.map((c) => [c.id, c]))
  const commit = map.get(id)
  if (
    !commit ||
    map.size !== commits.length ||
    !reachableCommits(map, commit.rootRepositoryId, id) ||
    commit.snapshot.some((e) => e.kind !== 'data')
  )
    return
  return {
    commitId: id,
    documents: commit.snapshot.length,
    characters: commit.snapshot.reduce((n, e) => n + (e.kind === 'data' ? e.content.length : 0), 0),
  }
}
