import { canAdvanceVersion } from '../../../core/resource/resource-version.core.ts'
import {
  finishRun,
  inventorySnapshot,
  nextWorkflowDay,
  queueRun,
  retryRun,
} from '../domain/repository-actions-manual-workflow.policy.ts'
import type {
  AutomaticWorkflowTrigger,
  ManualRun,
  WorkflowTriggerConfiguration,
} from '../domain/repository-actions-manual-workflow.policy.ts'
import type {
  WorkflowCommand,
  WorkflowResult,
  WorkflowStore,
  WorkflowTransaction,
} from '../ports/outbound/repository-manual-workflow.out-port.ts'
import type { VersionScope } from '../ports/outbound/repository-store.out-port.ts'

export async function manageManualWorkflow(
  subject: string,
  input: WorkflowCommand,
  store: WorkflowStore,
  facts: { id: string; at: number; fingerprint: string },
): Promise<WorkflowResult> {
  if (subject !== input.subject) return { status: 'forbidden' }
  return store.transact(async (tx) => {
    const access = await tx.access(subject)
    if (!access?.canRead || access.ownerId !== input.ownerId) return { status: 'not-found' }
    if (!access.canWrite || access.archived) return { status: 'forbidden' }
    if (
      (input.action === 'configureTriggers' ||
        input.action === 'enable' ||
        input.action === 'disable') &&
      !access.owner
    )
      return { status: 'forbidden' }
    const prior = await tx.receipt()
    if (prior)
      return prior.fingerprint === facts.fingerprint &&
        prior.ownerGeneration === access.ownerGeneration
        ? prior.result
        : { status: 'conflict' }
    const receipt = (result: Extract<WorkflowResult, { status: 'ok' }>) => ({
      fingerprint: facts.fingerprint,
      ownerGeneration: access.ownerGeneration,
      result,
    })
    if (input.action === 'configureTriggers') {
      if (!access.owner) return { status: 'forbidden' }
      const current = await tx.configuration()
      if (
        (current?.version ?? 0) !== input.expectedVersion ||
        !canAdvanceVersion(input.expectedVersion)
      )
        return { status: 'conflict' }
      const result = { status: 'ok' } as const
      tx.save({
        configuration: {
          version: input.expectedVersion + 1,
          actorId: subject,
          ownerId: access.ownerId,
          ownerGeneration: access.ownerGeneration,
          configuredAt: facts.at,
          daily: input.daily,
          issueClosed: input.issueClosed,
          nextAt: input.daily && access.enabled ? nextWorkflowDay(facts.at) : null,
        },
        receipt: receipt(result),
      })
      return result
    }
    if (input.action === 'enable' || input.action === 'disable') {
      if (!access.owner) return { status: 'forbidden' }
      const result = { status: 'ok' } as const
      const config = await tx.configuration()
      const enabled = input.action === 'enable'
      const current =
        config?.ownerId === access.ownerId && config.ownerGeneration === access.ownerGeneration
      const changed = enabled !== access.enabled && current
      if (changed && !canAdvanceVersion(config.version)) return { status: 'conflict' }
      tx.save({
        enabled,
        receipt: receipt(result),
        ...(changed && {
          configuration: {
            ...config,
            version: config.version + 1,
            configuredAt: facts.at,
            nextAt: enabled && config.daily ? nextWorkflowDay(facts.at) : null,
          },
        }),
      })
      return result
    }
    let run: ManualRun | undefined
    if (input.action === 'dispatch') {
      if (!access.enabled) return { status: 'forbidden' }
      const state = await tx.state()
      const branch = state?.branches.find((b) => b.name === input.branch)
      if (!branch || branch.headCommitId !== input.expectedHeadCommitId)
        return { status: 'conflict' }
      if (await tx.run(facts.id)) return { status: 'conflict' }
      run = queueRun({
        id: facts.id,
        repositoryId: input.repositoryId,
        actorId: subject,
        at: facts.at,
        ref: branch.name,
        commitId: branch.headCommitId,
        ownerId: access.ownerId,
        ownerGeneration: access.ownerGeneration,
      })
    } else if ('runId' in input && ['cancel', 'rerun'].includes(input.action)) {
      const existing = await tx.run(input.runId)
      if (!existing) return { status: 'not-found' }
      if (
        existing.ownerId !== access.ownerId ||
        existing.ownerGeneration !== access.ownerGeneration ||
        existing.attempts.at(-1)?.number !== input.expectedAttempt
      )
        return { status: 'conflict' }
      if (input.action === 'cancel')
        run = finishRun(existing, input.expectedAttempt, facts.at, {
          conclusion: 'cancelled',
          log: 'Cancelled before execution',
        })
      else {
        if (!access.enabled) return { status: 'forbidden' }
        const original = await tx.access(existing.trigger.actorId)
        if (!(await currentAutomaticGrant(tx, existing, original))) return { status: 'forbidden' }
        if (!original?.canWrite || original.ownerGeneration !== access.ownerGeneration)
          return { status: 'forbidden' }
        run = retryRun(existing, subject, facts.at)
      }
    }
    if (!run) return { status: 'conflict' }
    const result = { status: 'ok', runId: run.trigger.id } as const
    tx.save({
      run,
      queue: run.conclusion === null ? 'enqueue' : 'remove',
      receipt: receipt(result),
    })
    return result
  })
}

/** One bounded job; the actual artifact, terminal attempt and queue acknowledgement commit together. */
export async function executeManualWorkflow(
  scope: Pick<VersionScope, 'repositoryId'>,
  runId: string,
  store: WorkflowStore,
  clock = Date.now,
): Promise<boolean> {
  return store.transact(async (tx) => {
    const run = await tx.run(runId)
    const attempt = run?.attempts.at(-1)
    if (
      !run ||
      run.trigger.repositoryId !== scope.repositoryId ||
      !attempt ||
      attempt.status !== 'queued'
    )
      return false
    const original = await tx.access(run.trigger.actorId)
    const requester =
      attempt.actorId === run.trigger.actorId ? original : await tx.access(attempt.actorId)
    const startedAt = Math.max(clock(), attempt.queuedAt)
    let next: ManualRun | undefined
    if (
      !original?.canWrite ||
      !requester?.canWrite ||
      !(await currentAutomaticGrant(tx, run, original)) ||
      original.archived ||
      !original.enabled ||
      original.ownerId !== run.ownerId ||
      original.ownerGeneration !== run.ownerGeneration ||
      requester.ownerGeneration !== run.ownerGeneration
    ) {
      next = finishRun(run, attempt.number, startedAt, {
        conclusion: 'cancelled',
        log: 'Current execution authorization or workflow configuration no longer permits execution',
      })
    } else {
      const state = await tx.state()
      const artifact = state && inventorySnapshot(state.commits, run.trigger.commitId)
      const completedAt = Math.max(clock(), startedAt)
      next = finishRun(
        run,
        attempt.number,
        completedAt,
        artifact
          ? { conclusion: 'success', startedAt, artifact }
          : { conclusion: 'failure', startedAt, log: 'Pinned snapshot is missing or invalid' },
      )
    }
    if (!next) return false
    tx.save({ run: next, queue: 'remove' })
    return true
  })
}

/** Read workflow controls from the current source authorization, not from a client claim. */
export async function readManualWorkflow(subject: string, ownerId: string, store: WorkflowStore) {
  return store.transact(async (tx) => {
    const access = await tx.access(subject)
    if (!access || access.ownerId !== ownerId) return { status: 'not-found' } as const
    const config = await tx.configuration()
    const current =
      config?.ownerId === access.ownerId && config.ownerGeneration === access.ownerGeneration
    return {
      status: 'ok',
      triggers: {
        version: config?.version ?? 0,
        daily: current && config.daily,
        issueClosed: current && config.issueClosed,
        nextAt: current ? config.nextAt : null,
      },
      enabled: access.enabled,
      canManage: access.owner && access.canWrite,
      canRun: access.canWrite,
    } as const
  })
}

/** Retry only the pending references returned by the bounded source queue; each run has its own transaction. */
export async function retryManualWorkflows(
  pending: () => Promise<Array<{ repositoryId: string; runId: string }>>,
  storeFor: (id: string) => WorkflowStore,
) {
  const results = await Promise.allSettled(
    (await pending()).map(({ repositoryId, runId }) =>
      executeManualWorkflow({ repositoryId }, runId, storeFor(repositoryId)),
    ),
  )
  return results.filter((r) => r.status === 'rejected').length
}

/**
 * An accepted dispatch/rerun is durable before attempting execution.
 * Failure of the opportunistic execution leaves the committed queue available for retry.
 */
export async function submitManualWorkflow(
  subject: string,
  input: WorkflowCommand,
  store: WorkflowStore,
  facts: Parameters<typeof manageManualWorkflow>[3],
  reportPending: (error: unknown) => void,
) {
  const result = await manageManualWorkflow(subject, input, store, facts)
  if (
    result.status === 'ok' &&
    result.runId &&
    (input.action === 'dispatch' || input.action === 'rerun')
  ) {
    try {
      await executeManualWorkflow(input, result.runId, store)
    } catch (error) {
      reportPending(error)
    }
  }
  return result
}

async function currentAutomaticGrant(
  tx: WorkflowTransaction,
  run: ManualRun,
  access: Awaited<ReturnType<WorkflowTransaction['access']>>,
) {
  if (run.trigger.type === 'workflow_dispatch') return true
  const config = await tx.configuration()
  return (
    !!config &&
    !!access?.owner &&
    config.actorId === run.trigger.actorId &&
    config.ownerId === run.ownerId &&
    config.ownerGeneration === run.ownerGeneration &&
    config.version === run.trigger.configurationVersion &&
    (run.trigger.type === 'schedule' ? config.daily : config.issueClosed)
  )
}

/** Execute a real pinned snapshot for the due slot or immutable closure fact, once.
 * The automatic grant is the configuring Owner's authority, never the event actor's.
 * A missed daily window is coalesced, not replayed repeatedly after recovery.
 */
export async function triggerAutomaticWorkflow(
  repositoryId: string,
  occurrence:
    | { type: 'schedule'; now: number }
    | { type: 'issue.closed'; now: number; id: string; occurredAt: number; actorId: string },
  store: WorkflowStore,
  stableId: (key: string) => string,
) {
  return store.transact(async (tx) => {
    const config = await tx.configuration()
    if (!config) return false
    let automatic: AutomaticWorkflowTrigger
    let advance: WorkflowTriggerConfiguration | undefined
    if (occurrence.type === 'schedule') {
      if (!config.daily || config.nextAt === null || config.nextAt > occurrence.now) return false
      automatic = {
        type: 'schedule',
        occurredAt: config.nextAt,
        configurationVersion: config.version,
      }
      advance = { ...config, nextAt: nextWorkflowDay(occurrence.now) }
    } else {
      if (
        !config.issueClosed ||
        occurrence.occurredAt <= config.configuredAt ||
        occurrence.occurredAt > occurrence.now
      )
        return false
      automatic = {
        type: 'issue.closed',
        occurredAt: occurrence.occurredAt,
        configurationVersion: config.version,
        sourceEventId: occurrence.id,
        sourceActorId: occurrence.actorId,
      }
    }
    const access = await tx.access(config.actorId)
    const grant =
      access?.owner &&
      access.canWrite &&
      access.ownerId === config.ownerId &&
      access.ownerGeneration === config.ownerGeneration
    if (!grant || access.archived || !access.enabled) {
      if (advance) tx.save({ configuration: grant ? advance : { ...advance, nextAt: null } })
      return false
    }
    const id = stableId(
      automatic.type === 'schedule'
        ? 'schedule:' + automatic.occurredAt
        : 'issue.closed:' + automatic.sourceEventId,
    )
    if (await tx.run(id)) {
      if (advance) tx.save({ configuration: advance })
      return false
    }
    const state = await tx.state()
    const branch = state?.branches.find((b) => b.name === state.defaultBranch)
    if (!branch?.headCommitId) {
      if (advance) tx.save({ configuration: advance })
      return false
    }
    const run = queueRun({
      id,
      repositoryId,
      actorId: config.actorId,
      at: occurrence.now,
      ref: branch.name,
      commitId: branch.headCommitId,
      ownerId: config.ownerId,
      ownerGeneration: config.ownerGeneration,
      automatic,
    })
    if (!run) return false
    // This fixed, bounded job needs no deferred side effect. Its outcome and occurrence receipt
    // commit with the source delivery acknowledgement or due-slot advance.
    const artifact = inventorySnapshot(state!.commits, branch.headCommitId)
    const completed = finishRun(
      run,
      1,
      occurrence.now,
      artifact
        ? { conclusion: 'success', startedAt: occurrence.now, artifact }
        : {
            conclusion: 'failure',
            startedAt: occurrence.now,
            log: 'Pinned snapshot is missing or invalid',
          },
    )
    if (!completed) return false
    tx.save({ run: completed, ...(advance && { configuration: advance }) })
    return true
  })
}

/** A rejected UTC slot remains due, independent of successful slots in this bounded batch. */
export async function triggerScheduledWorkflows(
  now: number,
  due: (now: number) => Promise<ReadonlyArray<string>>,
  store: (id: string) => WorkflowStore,
  occurrenceId: (repository: string, key: string) => string,
  report: (reason: unknown) => void,
) {
  const ids = await due(now)
  const results = await Promise.allSettled(
    ids.map((repositoryId) =>
      triggerAutomaticWorkflow(
        repositoryId,
        { type: 'schedule', now },
        store(repositoryId),
        (key) => occurrenceId(repositoryId, key),
      ),
    ),
  )
  for (const result of results) if (result.status === 'rejected') report(result.reason)
  return results.filter((result) => result.status === 'rejected').length
}
