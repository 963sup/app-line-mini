import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import {
  snapshotTriggers,
  snapshotWorkflow,
} from '../domain/repository-actions-automations.service.ts'
import { findWorkflow } from '../domain/repository-actions-workflows.aggregate.ts'

const resource = v.object({
  ownerId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  runId: v.optional(v.string()),
})
function input(detail: boolean) {
  return v.pipe(
    v.object({ resource, query: v.record(v.string(), v.string()) }),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      const {
        resource: { ownerId, repositoryId, runId: address },
        query,
      } = dataset.value
      const runId = address ?? null
      const workflow = findWorkflow(query.workflow)?.id
      if (
        ['runId', 'repositoryId', 'ownerId'].some((key) => Object.hasOwn(query, key)) ||
        repositoryId.includes('/') ||
        (runId !== null && !/^[a-f0-9]{64}$/.test(runId)) ||
        detail !== (runId !== null) ||
        (Object.hasOwn(query, 'workflow') && (!workflow || runId !== null))
      ) {
        addIssue({ message: '無效的 Workflow 資源或查詢' })
        return NEVER
      }
      return { ownerId, repositoryId, runId, workflow }
    }),
  )
}
const inventory = v.object({
  commitId: resourceFieldSchema,
  documents: v.number(),
  characters: v.number(),
})
const manualRun = v.object({
  workflow: v.literal(snapshotWorkflow),
  workflowVersion: v.literal(1),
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
      status: v.picklist(['queued', 'completed']),
      conclusion: v.optional(v.picklist(['success', 'failure', 'cancelled'])),
      startedAt: v.optional(v.number()),
      completedAt: v.optional(v.number()),
      log: v.optional(v.string()),
      artifact: v.optional(inventory),
    }),
  ),
  conclusion: v.nullable(v.picklist(['success', 'failure', 'cancelled'])),
})
const actions = {
  list: { operationId: 'repository.actionRun.list', input: input(false) },
  read: { operationId: 'repository.actionRun.read', input: input(true) },
}
export const readActionRunsContract = {
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}',
    status: 200,
  },
  actions,
  input: v.union([actions.list.input, actions.read.input]),
  output: v.union([
    v.object({ status: v.literal('ok'), runs: v.array(manualRun) }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) }),
  ]),
} as const
