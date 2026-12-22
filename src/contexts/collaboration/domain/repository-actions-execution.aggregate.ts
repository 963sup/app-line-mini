import { validRunHistory } from './repository-actions-run.vo.ts'
import type {
  WorkflowConclusion,
  WorkflowRunAttempt,
  WorkflowRunNumber,
  WorkflowRunStatus,
  WorkflowVersion,
} from './repository-actions-run.vo.ts'
import { attemptTiming, isAttemptTime } from './repository-actions-attempt-timing.vo.ts'

type WorkflowAttempt<TOutput> = Readonly<{
  number: WorkflowRunAttempt
  actorId: string
  queuedAt: number
  changedAt?: number
  status: WorkflowRunStatus
  conclusion?: WorkflowConclusion
  startedAt?: number
  completedAt?: number
  debugLogging?: boolean
  log?: string
  artifact?: TOutput
}>

/** Coordinates attempts without knowing the operation, its input or its result shape. */
export type Execution<TOutput> = Readonly<{
  workflow: string
  workflowVersion: WorkflowVersion
  runNumber: WorkflowRunNumber
  attempts: ReadonlyArray<WorkflowAttempt<TOutput>>
  conclusion: WorkflowConclusion | null
}>
type WorkflowDefinition = Readonly<{
  id: string
  version: WorkflowVersion
  summary: string
  triggers: ReadonlyArray<string>
}>
/** Pin the version and create the first attempt only for a supported trigger. */
export function queueExecution<const TDefinition extends WorkflowDefinition>(
  definition: TDefinition,
  trigger: string,
  input: { runNumber: number | undefined; actorId: string; at: number },
) {
  if (
    !definition.triggers.includes(trigger) ||
    !Number.isSafeInteger(definition.version) ||
    definition.version < 1 ||
    !definition.id ||
    !input.actorId ||
    !input.runNumber ||
    !Number.isSafeInteger(input.runNumber) ||
    input.runNumber < 1 ||
    !Number.isSafeInteger(input.at) ||
    !isAttemptTime(input.at)
  )
    return
  return {
    workflow: definition.id as TDefinition['id'],
    workflowVersion: definition.version as TDefinition['version'],
    runNumber: input.runNumber,
    attempts: [{ number: 1, actorId: input.actorId, queuedAt: input.at, status: 'queued' }],
    conclusion: null,
  } as const
}
/** Bind the pinned definition and typed outcome once per workflow. */
export function executionPolicy<TOutput, TRun extends Execution<TOutput>>(
  definition: WorkflowDefinition & {
    id: TRun['workflow']
    version: TRun['workflowVersion']
  },
) {
  function accepts(run: TRun) {
    return (
      run.workflow === definition.id &&
      run.workflowVersion === definition.version &&
      validRunHistory(run)
    )
  }
  /** Waiting retains the original start and cannot finish before resumption except by cancellation. */
  function transition(
    run: TRun,
    expected: number,
    at: number,
    status: 'in_progress' | 'waiting',
  ): TRun | undefined {
    const last = run.attempts.at(-1)
    if (
      !last ||
      !accepts(run) ||
      last.number !== expected ||
      !isAttemptTime(at) ||
      !Number.isSafeInteger(at) ||
      at < (last.changedAt ?? last.startedAt ?? last.queuedAt)
    )
      return
    if (
      status === 'waiting'
        ? last.status !== 'in_progress'
        : last.status !== 'queued' && last.status !== 'waiting'
    )
      return
    return {
      ...run,
      attempts: [
        ...run.attempts.slice(0, -1),
        { ...last, status, startedAt: last.startedAt ?? at, changedAt: at },
      ],
    }
  }
  function retryRun(
    run: TRun,
    actorId: string,
    at: number,
    debugLogging = false,
  ): TRun | undefined {
    if (!accepts(run)) return
    const previous = run.attempts.at(-1)
    if (
      !previous ||
      previous.status !== 'completed' ||
      run.attempts.length >= 10 ||
      !Number.isSafeInteger(at) ||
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
  function finishRun(
    run: TRun,
    expectedAttempt: number,
    at: number,
    outcome:
      | { conclusion: 'success'; startedAt: number; artifact: TOutput }
      | { conclusion: 'failure' | 'cancelled'; startedAt?: number; log: string },
  ): TRun | undefined {
    if (!accepts(run)) return
    const previous = run.attempts.at(-1)
    if (
      !previous ||
      previous.status === 'completed' ||
      (previous.status === 'waiting' && outcome.conclusion !== 'cancelled') ||
      (previous.status === 'queued' && outcome.conclusion === 'success') ||
      (previous.startedAt !== undefined &&
        outcome.startedAt !== undefined &&
        outcome.startedAt !== previous.startedAt) ||
      at < (previous.changedAt ?? previous.queuedAt) ||
      previous.number !== expectedAttempt ||
      !isAttemptTime(previous.queuedAt) ||
      !Number.isSafeInteger(at) ||
      !isAttemptTime(at) ||
      at < previous.queuedAt
    )
      return
    const startedAt = previous.startedAt ?? outcome.startedAt
    const timing = attemptTiming(previous.queuedAt, startedAt, at)
    if (
      startedAt !== undefined &&
      (!Number.isSafeInteger(startedAt) || timing?.processingMs === undefined)
    )
      return
    const summary = outcome.conclusion === 'success' ? definition.summary : outcome.log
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
    const attempt: WorkflowAttempt<TOutput> = {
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
  return { transition, retryRun, finishRun }
}
