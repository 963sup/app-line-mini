import { snapshotDefinition } from '../domain/repository-actions-automations.service.ts'
import { workflowState } from '../domain/repository-actions-run.vo.ts'
import { repositoryPaths } from './repository-path.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

const permissions = {
  enabled: v.boolean(),
  triggers: v.optional(
    v.object({
      version: v.number(),
      daily: v.boolean(),
      issueClosed: v.boolean(),
      nextAt: v.nullable(v.number()),
    }),
  ),
  canManage: v.boolean(),
  canRun: v.boolean(),
}
export const readManualWorkflowContract = {
  operationId: 'repository.workflow.read',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/repos/$owner/$repo/actions/workflows/$workflow_id',
    status: 200,
  },
  input: v.strictObject({
    subject: v.optional(resourceFieldSchema),
    ownerId: resourceFieldSchema,
    repositoryId: v.pipe(v.string(), v.uuid()),
  }),
  rpcOutput: v.union([
    v.object({ status: v.literal('ok'), ...permissions }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) }),
  ]),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      id: v.pipe(v.string(), v.nonEmpty(), v.maxLength(128)),
      node_id: v.string(),
      name: v.string(),
      path: v.string(),
      state: v.picklist(['active', 'disabled_manually']),
      url: v.string(),
      html_url: v.string(),
      badge_url: v.string(),
      created_at: v.pipe(v.string(), v.isoTimestamp()),
      updated_at: v.pipe(v.string(), v.isoTimestamp()),
      ...permissions,
    }),
    v.object({ status: v.picklist(['not-found', 'forbidden', 'unauthenticated']) }),
  ]),
} as const

export function workflowProjection(
  route: { owner: string; repo: string },
  repositoryId: string,
  row: { enabled: boolean; createdAt: number; updatedAt: number },
) {
  const paths = repositoryPaths(route.owner, route.repo)
  const path = 'actions/workflows/' + snapshotDefinition.id
  const url = paths.url + '/' + path
  return {
    id: snapshotDefinition.id,
    node_id: 'Workflow:' + repositoryId + ':' + snapshotDefinition.id,
    name: snapshotDefinition.name,
    path,
    state: workflowState(row.enabled),
    url,
    html_url: paths.html_url + '/' + path,
    badge_url: url + '?badge=1',
    created_at: new Date(row.createdAt).toISOString(),
    updated_at: new Date(row.updatedAt).toISOString(),
  }
}
