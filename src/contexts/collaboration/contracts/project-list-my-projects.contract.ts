import { issueCloseReasons } from './repository-public.api.ts'
import { projectLayouts } from '../domain/project-tracking-project-view.entity.ts'
import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import type { ProjectListEntry } from '../ports/outbound/project-list-my-projects.out-port.ts'
import {
  isAccountId,
  isOrganizationId,
} from '../../governance/contracts/organization-public.api.ts'
import {
  projectFieldSchema,
  projectFieldValueSchema,
} from './project-field-manage-fields.contract.ts'

import { roadmapSchema } from './project-view-manage-views.contract.ts'

const item = v.variant('kind', [
  v.object({
    kind: v.literal('draft'),
    id: v.string(),
    title: v.string(),
    body: v.optional(v.string()),
    contentVersion: v.optional(v.number()),
    fieldValues: v.optional(v.array(projectFieldValueSchema)),
  }),
  v.pipe(
    v.object({
      kind: v.literal('issue'),
      id: v.string(),
      issueId: v.string(),
      repositoryId: v.string(),
      repositoryOwnerId: v.string(),
      repositoryName: v.string(),
      number: v.number(),
      title: v.string(),
      closeReason: v.nullable(v.picklist(issueCloseReasons)),
      graph: v.optional(
        v.object({
          open: v.boolean(),
          outgoing: v.array(
            v.object({ kind: v.picklist(['blocks', 'sub-issue']), targetId: v.string() }),
          ),
          source: v.optional(
            v.object({
              branch: v.string(),
              commitId: v.string(),
              documentId: v.string(),
              blockId: v.string(),
            }),
          ),
          evidence: v.array(
            v.object({
              fileId: v.string(),
              revisionId: v.string(),
              title: v.string(),
              version: v.number(),
            }),
          ),
        }),
      ),
      workPosition: v.optional(
        v.object({ templateKey: v.string(), labelId: v.string(), labelName: v.string() }),
      ),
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
    // Older rows may lack open evidence. A closed Issue can never assert that it is open.
    v.check(({ graph, closeReason }) => !graph?.open || closeReason === null),
  ),
])
// Persisted project and view records can include older public fields alongside these current fields.
const project: v.GenericSchema<unknown, ProjectListEntry> = v.looseObject({
  id: v.string(),
  number: v.number(),
  title: v.string(),
  createdAt: v.optional(v.number()),
  createdBy: v.optional(v.string()),
  updatedAt: v.optional(v.number()),
  visibility: v.optional(v.looseObject({ visible: v.boolean(), version: v.number() })),
  lifecycle: v.optional(
    v.looseObject({ closed: v.boolean(), version: v.number(), closedAt: v.optional(v.number()) }),
  ),
  views: v.optional(
    v.array(
      v.looseObject({
        id: v.string(),
        name: v.string(),
        layout: v.picklist(projectLayouts),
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

const scope = {
  organizationId: v.exactOptional(v.custom<string>(isOrganizationId)),
  expectedSubject: v.exactOptional(v.custom<string>(isAccountId)),
}

export const listMyProjectsContract = {
  operationId: 'project.project.listOwned',
  authentication: 'required',
  input: v.pipe(
    v.unknown(),
    v.check((value) => !Array.isArray(value)),
    v.union([
      v.strictObject({
        ...scope,
        projectNumber: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
        graph: v.exactOptional(v.literal(true)),
      }),
      v.strictObject({
        ...scope,
        projectNumber: v.optional(v.undefined()),
        summaryOnly: v.exactOptional(v.literal(true)),
      }),
    ]),
  ),
  output: v.union([
    v.object({
      status: v.literal('ok'),
      projects: v.array(project),
      canCreate: v.boolean(),
      canManage: v.boolean(),
      canLinkRepository: v.boolean(),
    }),
    v.object({ status: v.picklist(['forbidden', 'unauthenticated']) }),
  ]),
  http: { method: 'GET', path: '/api/projects/boards', status: 200 },
} as const satisfies OperationContract
