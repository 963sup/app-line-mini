import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'
import { findWorkflow } from '../../../domain/actions/workflows.ts'
import { closeReason } from '../issue/issue-schema.ts'

const resource = v.object({ ownerId: id, repositoryId: id, runId: v.optional(v.string()) })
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
        (query.workflow !== undefined && (!workflow || runId !== null))
      ) {
        addIssue({ message: '無效的 Workflow 資源或查詢' })
        return NEVER
      }
      return { ownerId, repositoryId, runId, workflow }
    }),
  )
}
const run = v.object({
  trigger: v.object({
    type: v.literal('issue.closed'),
    id: v.string(),
    occurredAt: v.number(),
    version: v.number(),
    repositoryId: v.string(),
    issueId: v.string(),
    number: v.number(),
    actorId: v.string(),
    reason: closeReason,
  }),
  workflow: v.string(),
  workflowVersion: v.literal(1),
  conclusion: v.literal('success'),
  result: v.picklist(['recorded', 'earned', 'already-earned', 'not-applicable']),
})
const actions = {
  list: { operationId: 'repository.actionRun.list', input: input(false) },
  read: { operationId: 'repository.actionRun.read', input: input(true) },
}
export const contract = {
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repositories/$ownerId/$repositoryId/actions/runs/{-$runId}',
    status: 200,
  },
  actions,
  input: v.union([actions.list.input, actions.read.input]),
  output: v.union([
    v.object({ status: v.literal('ok'), runs: v.array(run) }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) }),
  ]),
} as const
