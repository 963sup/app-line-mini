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
