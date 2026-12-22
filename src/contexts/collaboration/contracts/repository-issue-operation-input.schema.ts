import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import { expectedActor } from '../../../core/resource/resource-input.core.ts'
import { parseIssueResource } from './repository-issue-resource.schema.ts'
import { parseManageIssueInput } from './repository-manage-issue-input.schema.ts'

const resource = v.object({
  ownerId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  issueNumber: v.optional(v.string()),
})

const actor = { expectedSubject: v.optional(resourceFieldSchema) }
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const login = v.pipe(v.string(), v.maxLength(39), v.regex(/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/))
const metadata = {
  status: v.optional(v.picklist(['Draft', 'Backlog', 'Todo', 'In progress', 'In review'])),
  type: v.optional(
    v.pipe(
      v.string(),
      v.trim(),
      v.nonEmpty(),
      v.maxLength(100),
      v.check((x) => x !== '*' && x !== 'none'),
    ),
  ),
  issue_field_values: v.optional(
    v.pipe(
      v.array(
        v.strictObject({
          field_id: v.pipe(v.string(), v.regex(/^[a-z0-9_-]{1,100}$/)),
          value: v.union([v.pipe(v.string(), v.maxLength(512)), v.pipe(v.number(), v.finite())]),
        }),
      ),
      v.maxLength(50),
      v.check((xs) => new Set(xs.map((x) => x.field_id)).size === xs.length),
    ),
  ),
}
const classification = {
  labels: v.optional(
    v.pipe(
      v.array(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(100))),
      v.maxLength(50),
      v.check((names) => new Set(names.map((name) => name.toLowerCase())).size === names.length),
    ),
  ),
  milestone: v.optional(v.nullable(v.pipe(v.number(), v.safeInteger(), v.minValue(1)))),
}
const commandBodies = {
  classify: v.strictObject({ ...actor, ...classification, expectedVersion: version }),
  create: v.strictObject({
    ...actor,
    title: resourceFieldSchema,
    ...metadata,
    ...classification,
    parent_issue_id: v.optional(
      v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500), v.regex(/^[^/]+$/)),
    ),
    assignee: v.optional(v.nullable(login)),
    assignees: v.optional(v.pipe(v.array(login), v.maxLength(1))),
    requestId: resourceFieldSchema,
    body: v.optional(v.string()),
    sourceBlock: v.optional(
      v.strictObject({
        branch: resourceFieldSchema,
        commitId: resourceFieldSchema,
        documentId: resourceFieldSchema,
        blockId: resourceFieldSchema,
      }),
    ),
  }),
  comment: v.strictObject({ ...actor, body: v.string(), requestId: resourceFieldSchema }),
  edit: v.strictObject({
    ...metadata,
    ...actor,
    title: resourceFieldSchema,
    body: v.string(),
    expectedContentRevision: version,
  }),
  close: v.strictObject({
    ...actor,
    state: v.literal('closed'),
    duplicate_issue_id: v.optional(
      v.pipe(v.string(), v.nonEmpty(), v.maxLength(1500), v.regex(/^[^/]+$/)),
    ),
    state_reason: v.optional(v.string()),
    expectedVersion: version,
  }),
  reopen: v.strictObject({ ...actor, state: v.literal('open'), expectedVersion: version }),
  assign: v.strictObject({
    ...actor,
    assigneeId: v.nullable(resourceFieldSchema),
    expectedVersion: version,
  }),
}

/** Route-supplied addresses remain separate from untrusted request fields. */
export function issueCommandInput(
  action: 'classify' | 'create' | 'comment' | 'assign' | 'close' | 'reopen' | 'edit',
) {
  return v.pipe(
    v.strictObject({ resource, body: commandBodies[action] }),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        const body = dataset.value.body
        if (action === 'classify') {
          if (!('expectedVersion' in body) || !('labels' in body || 'milestone' in body))
            throw Error('Missing classification')
          const { ownerId, repositoryId, issueNumber } = parseIssueResource(dataset.value.resource)
          if (!issueNumber) throw Error('Missing issue')
          return {
            ...expectedActor(body),
            action,
            ownerId,
            repositoryId,
            issueNumber,
            expectedVersion: body.expectedVersion,
            labels: body.labels,
            milestone: body.milestone,
          }
        }
        const command = parseManageIssueInput(body, {
          ...dataset.value.resource,
          comments: action === 'comment',
        })
        if (command.action !== action) throw new Error('Issue action mismatch')
        if (command.action === 'edit' && 'title' in body)
          return {
            ...command,
            ...(body.status && { workflowStatus: body.status }),
            ...(body.type && { issueType: body.type }),
            ...(body.issue_field_values && { issueFields: body.issue_field_values }),
          }
        if (command.action === 'create' && 'assignee' in body && 'assignees' in body)
          throw Error('Ambiguous assignment')
        if (
          command.action === 'create' &&
          'sourceBlock' in body &&
          body.sourceBlock &&
          body.labels !== undefined
        )
          throw Error('Choose inherited or explicit labels')
        if (command.action === 'create' && 'title' in body && 'requestId' in body)
          return {
            ...command,
            initialLogin: body.assignee ?? body.assignees?.[0],
            ...(body.status && { workflowStatus: body.status }),
            ...(body.parent_issue_id && { parentIssueId: body.parent_issue_id }),
            ...(body.labels?.length && { initialLabels: body.labels }),
            ...(body.milestone && { initialMilestone: body.milestone }),
            ...(body.type && { issueType: body.type }),
            ...(body.issue_field_values && { issueFields: body.issue_field_values }),
          }
        return command
      } catch {
        addIssue({ message: '無效的 Issue 操作' })
        return NEVER
      }
    }),
  )
}

export const assignmentInput = v.union([
  issueCommandInput('assign'),
  v.pipe(
    v.strictObject({
      resource,
      body: v.strictObject({
        ...actor,
        expectedVersion: version,
        assignee: v.optional(v.nullable(login)),
        assignees: v.optional(v.pipe(v.array(login), v.maxLength(1))),
      }),
    }),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      const { body, resource: address } = dataset.value
      try {
        if ('assignee' in body === 'assignees' in body) throw Error('Ambiguous assignee')
        const { ownerId, repositoryId, issueNumber } = parseIssueResource(address)
        if (!issueNumber) throw Error('Missing issue number')
        return {
          ...expectedActor(body),
          ownerId,
          repositoryId,
          issueNumber,
          expectedVersion: body.expectedVersion,
          action: 'assign-login' as const,
          loginName: body.assignee ?? body.assignees?.[0] ?? null,
        }
      } catch {
        addIssue({ message: 'Invalid issue assignment' })
        return NEVER
      }
    }),
  ),
])

export function issueQueryInput(detail: boolean) {
  return v.pipe(
    v.strictObject({ resource, body: v.strictObject(actor) }),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        const fields = Object(dataset.value.body)
        if (['ownerId', 'repositoryId', 'issueNumber', 'detailNumber'].some((key) => key in fields))
          throw new Error('資源識別須使用路徑')
        const {
          ownerId,
          repositoryId,
          issueNumber: detailNumber,
        } = parseIssueResource(dataset.value.resource)
        if (detail !== (detailNumber !== undefined)) throw new Error('Issue query mismatch')
        return { ...expectedActor(fields), ownerId, repositoryId, detailNumber }
      } catch {
        addIssue({ message: '無效的 Issue 查詢' })
        return NEVER
      }
    }),
  )
}
