import { jobResults, validJobHistory } from '../domain/repository-actions-jobs.service.ts'
import { conclusions, runStatuses, validRunHistory } from '../domain/repository-actions-run.vo.ts'
import { minimalRepository, repositoryPaths } from './repository-projection-fields.schema.ts'
import { calendarDayTimestamp, utcDayMs } from '../../../core/time/time-calendar-day.core.ts'
import { pagination } from './repository-version-resource.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import {
  snapshotDefinition,
  snapshotTriggers,
  snapshotWorkflow,
} from '../domain/repository-actions-automations.service.ts'
import { findWorkflow } from '../domain/repository-actions-workflows.aggregate.ts'

const resource = v.object({
  ownerId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  runId: v.optional(v.string()),
})
const exclude_pull_requests = v.optional(v.picklist(['true', 'false']))
const createdWindow = v.pipe(
  v.string(),
  v.rawTransform(({ dataset, addIssue, NEVER }) => {
    const [start, end = start, ...extra] = dataset.value.split('..')
    const from = calendarDayTimestamp(start)
    const last = calendarDayTimestamp(end)
    if (extra.length || from === undefined || last === undefined || last < from) {
      addIssue({ message: 'Invalid UTC day range' })
      return NEVER
    }
    return { from, until: last + utcDayMs }
  }),
)
export function runInput(detail: boolean) {
  return v.pipe(
    detail
      ? v.strictObject({ resource, exclude_pull_requests })
      : v.strictObject({
          resource,
          exclude_pull_requests,
          ...pagination,
          actor: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9-]{1,39}$/))),
          head_sha: v.optional(resourceFieldSchema),
          status: v.optional(
            v.picklist([
              ...runStatuses,
              ...conclusions,
              'action_required',
              'neutral',
              'skipped',
              'stale',
              'timed_out',
              'requested',
              'pending',
            ]),
          ),
          check_suite_id: v.optional(v.pipe(v.string(), v.regex(/^[0-9]+$/))),
          branch: v.optional(resourceFieldSchema),
          created: v.optional(createdWindow),
          event: v.optional(
            v.pipe(
              v.picklist(['issues', 'workflow_dispatch', 'schedule']),
              v.transform((value) => (value === 'issues' ? ('issue.closed' as const) : value)),
            ),
          ),
          workflow: v.optional(v.string()),
        }),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      const {
        resource: { ownerId, repositoryId, runId },
      } = dataset.value
      const {
        workflow: filter,
        page,
        per_page,
      } = 'page' in dataset.value
        ? dataset.value
        : { workflow: undefined, page: undefined, per_page: undefined }
      const workflow = findWorkflow(filter)?.id
      if (
        repositoryId.includes('/') ||
        detail !== (runId !== undefined) ||
        (runId !== undefined && !/^[a-f0-9]{64}$/.test(runId)) ||
        (filter !== undefined && !workflow) ||
        !Number.isSafeInteger(((page ?? 1) - 1) * (per_page ?? 1))
      ) {
        addIssue({ message: '無效的 Workflow 資源或查詢' })
        return NEVER
      }
      return {
        ownerId,
        repositoryId,
        runId: runId ?? null,
        workflow,
        page,
        per_page,
        ...('created' in dataset.value && { created: dataset.value.created }),
        ...('event' in dataset.value && { event: dataset.value.event }),
        ...('actor' in dataset.value && { actor: dataset.value.actor }),
        ...('head_sha' in dataset.value && { head_sha: dataset.value.head_sha }),
        ...('status' in dataset.value && { status: dataset.value.status }),
        ...('check_suite_id' in dataset.value && { checkSuiteId: dataset.value.check_suite_id }),
        ...('branch' in dataset.value && { branch: dataset.value.branch }),
      }
    }),
  )
}
const inventory = v.object({
  commitId: resourceFieldSchema,
  documents: v.number(),
  characters: v.number(),
})
const positive = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const unit = { id: resourceFieldSchema, number: positive, conclusion: v.picklist(jobResults) }
const job = v.object({
  ...unit,
  needs: v.array(resourceFieldSchema),
  reusedFrom: v.optional(positive),
  steps: v.array(
    v.object({ ...unit, output: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))) }),
  ),
})
export const manualRun = v.object({
  workflow: v.literal(snapshotWorkflow),
  runNumber: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  workflowVersion: v.literal(snapshotDefinition.version),
  trigger: v.object({
    type: v.picklist(snapshotTriggers),
    configurationVersion: v.optional(v.number()),
    sourceEventId: v.optional(resourceFieldSchema),
    sourceActorId: v.optional(resourceFieldSchema),
    id: resourceFieldSchema,
    repositoryId: resourceFieldSchema,
    actorId: resourceFieldSchema,
    occurredAt: v.number(),
    ref: resourceFieldSchema,
    commitId: resourceFieldSchema,
  }),
  ownerId: resourceFieldSchema,
  ownerGeneration: v.number(),
  attempts: v.array(
    v.object({
      number: v.number(),
      actorId: resourceFieldSchema,
      queuedAt: v.number(),
      status: v.picklist(runStatuses),
      conclusion: v.optional(v.picklist(conclusions)),
      startedAt: v.optional(v.number()),
      completedAt: v.optional(v.number()),
      log: v.optional(v.string()),
      artifact: v.optional(inventory),
      jobs: v.optional(v.array(job)),
      failedOnly: v.optional(v.boolean()),
    }),
  ),
  conclusion: v.nullable(v.picklist(conclusions)),
})
export const runRelations = {
  repository: minimalRepository,
  head_repository: minimalRepository,
  pull_requests: v.null(),
  head_commit: v.nullable(
    v.object({
      id: v.string(),
      tree_id: v.string(),
      message: v.string(),
      timestamp: v.string(),
      author: v.null(),
      committer: v.null(),
    }),
  ),
}
export const runFields = {
  id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  path: v.string(),
  html_url: v.string(),
  jobs_url: v.string(),
  logs_url: v.string(),
  check_suite_url: v.string(),
  cancel_url: v.string(),
  rerun_url: v.string(),
  artifacts_url: v.string(),
  node_id: v.string(),
  run_number: v.pipe(v.number(), v.safeInteger()),
  head_branch: v.string(),
  head_sha: v.string(),
  workflow_id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
  display_title: v.string(),
  event: v.string(),
  url: v.string(),
  workflow_url: v.string(),
  created_at: v.string(),
  updated_at: v.string(),
  run_attempt: v.pipe(v.number(), v.safeInteger()),
}
export function runProjection(
  route: { owner: string; repo: string },
  run: {
    workflow: string
    runNumber: number
    trigger: { id: string; ref: string; commitId: string; type: string; occurredAt: number }
    attempts: ReadonlyArray<{
      number: number
      queuedAt: number
      startedAt?: number
      completedAt?: number
    }>
  },
) {
  const { trigger, workflow } = run
  const last = run.attempts.at(-1)
  const definition = findWorkflow(workflow)
  if (!last || !definition) throw Error('Missing workflow or attempt')
  const paths = repositoryPaths(route.owner, route.repo)
  const root = paths.url + '/actions/'
  const url = root + 'runs/' + encodeURIComponent(trigger.id)
  return {
    id: trigger.id,
    node_id: 'WorkflowRun:' + trigger.id,
    run_number: run.runNumber,
    run_attempt: last.number,
    head_branch: trigger.ref,
    head_sha: trigger.commitId,
    workflow_id: workflow,
    display_title: definition.name,
    event: trigger.type === 'issue.closed' ? 'issues' : trigger.type,
    url,
    path: 'actions/workflows/' + encodeURIComponent(workflow),
    html_url: paths.html_url + '/actions/runs/' + encodeURIComponent(trigger.id),
    jobs_url: url + '/jobs',
    logs_url: url + '/logs',
    check_suite_url: url + '#checks',
    cancel_url: url + '/cancel',
    rerun_url: url + '/rerun',
    artifacts_url: url + '/artifacts',
    workflow_url: root + 'workflows/' + encodeURIComponent(workflow),
    created_at: new Date(trigger.occurredAt).toISOString(),
    updated_at: new Date(last.completedAt ?? last.startedAt ?? last.queuedAt).toISOString(),
  }
}
export function validSnapshotRun(run: v.InferOutput<typeof manualRun>) {
  return validRunHistory(run) && validJobHistory(snapshotDefinition.jobs, run.attempts)
}
export const checkedRun = v.pipe(
  v.object({ ...manualRun.entries, ...runFields, status: v.picklist(runStatuses) }),
  v.check((run) => validSnapshotRun(run)),
)
export const runFailure = v.object({
  status: v.picklist(['not-found', 'forbidden', 'unauthenticated']),
  message: v.string(),
})
