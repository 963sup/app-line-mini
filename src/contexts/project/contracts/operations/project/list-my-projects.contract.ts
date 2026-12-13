import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import type { ProjectListEntry } from '../../../application/ports/out/project/list-my-projects.ts'
import { isAccountId, organizationScope } from '../../../../account/contracts/index.ts'
import {
  projectFieldSchema,
  projectFieldValueSchema,
} from '../project-field/manage-fields.contract.ts'

function parseListMyProjectsInput(input: unknown): {
  organizationId?: string
  expectedSubject?: string
  projectNumber?: number
  summaryOnly?: true
} {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some(
      (key) => !['organizationId', 'expectedSubject', 'projectNumber', 'summaryOnly'].includes(key),
    )
  )
    throw new Error('無效的專案查詢')
  const projectNumber = 'projectNumber' in input ? input.projectNumber : undefined
  if (
    projectNumber !== undefined &&
    (typeof projectNumber !== 'number' || !Number.isSafeInteger(projectNumber) || projectNumber < 1)
  )
    throw new Error('無效的專案編號')
  if ('summaryOnly' in input && (input.summaryOnly !== true || projectNumber !== undefined))
    throw new Error('無效的清單投影')
  const scope = {
    ...organizationScope(input),
    ...(projectNumber !== undefined && { projectNumber }),
    ...('summaryOnly' in input && { summaryOnly: true as const }),
  }
  if (!('expectedSubject' in input)) return scope
  if (!isAccountId(input.expectedSubject)) throw new Error('無效的查詢身分')
  return { ...scope, expectedSubject: input.expectedSubject }
}

import { roadmapSchema } from '../project-view/manage-views.contract.ts'

const item = v.variant('kind', [
  v.object({
    kind: v.literal('draft'),
    id: v.string(),
    title: v.string(),
    body: v.optional(v.string()),
    contentVersion: v.optional(v.number()),
    fieldValues: v.optional(v.array(projectFieldValueSchema)),
  }),
  v.object({
    kind: v.literal('issue'),
    id: v.string(),
    issueId: v.string(),
    repositoryId: v.string(),
    repositoryOwnerId: v.string(),
    repositoryName: v.string(),
    number: v.number(),
    title: v.string(),
    closeReason: v.nullable(v.string()),
    milestone: v.optional(
      v.object({
        id: v.string(),
        number: v.number(),
        title: v.string(),
        dueOn: v.nullable(v.string()),
        state: v.picklist(['open', 'closed']),
      }),
    ),
    fieldValues: v.optional(v.array(projectFieldValueSchema)),
  }),
])
// Persisted project and view records can include older public fields alongside these current fields.
const project: v.GenericSchema<unknown, ProjectListEntry> = v.looseObject({
  id: v.string(),
  number: v.number(),
  title: v.string(),
  updatedAt: v.optional(v.number()),
  visibility: v.optional(v.looseObject({ visible: v.boolean(), version: v.number() })),
  lifecycle: v.optional(v.looseObject({ closed: v.boolean(), version: v.number() })),
  views: v.optional(
    v.array(
      v.looseObject({
        id: v.string(),
        name: v.string(),
        layout: v.picklist(['table', 'board', 'roadmap']),
        groupFieldId: v.optional(v.nullable(v.string())),
        roadmap: v.optional(v.nullable(roadmapSchema)),
        filter: v.string(),
        sort: v.picklist(['source', 'asc', 'desc']),
        version: v.number(),
      }),
    ),
  ),
  fields: v.optional(v.array(projectFieldSchema)),
  repositories: v.array(v.object({ id: v.string(), name: v.string() })),
  items: v.array(item),
  archivedItems: v.optional(v.array(item)),
})

export const contract = {
  operationId: 'project.project.listOwned',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseListMyProjectsInput)),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      projects: v.array(project),
      canCreate: v.optional(v.boolean()),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
  http: { method: 'POST', path: '/api/project/list-my-projects', status: 200 },
} as const satisfies OperationContract
