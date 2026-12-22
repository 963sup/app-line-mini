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
const envelope = v.object({ resource, body: v.unknown() })

const actor = { expectedSubject: v.optional(resourceFieldSchema) }
const version = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const commandBodies = {
  create: v.strictObject({
    ...actor,
    title: resourceFieldSchema,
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
    ...actor,
    title: resourceFieldSchema,
    body: v.string(),
    expectedContentRevision: version,
  }),
  close: v.strictObject({
    ...actor,
    state: v.literal('closed'),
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
  action: 'create' | 'comment' | 'assign' | 'close' | 'reopen' | 'edit',
) {
  return v.pipe(
    v.strictObject({ resource, body: commandBodies[action] }),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        const command = parseManageIssueInput(dataset.value.body, {
          ...dataset.value.resource,
          comments: action === 'comment',
        })
        if (command.action !== action) throw new Error('Issue action mismatch')
        return command
      } catch {
        addIssue({ message: '無效的 Issue 操作' })
        return NEVER
      }
    }),
  )
}

export function issueQueryInput(detail: boolean) {
  return v.pipe(
    envelope,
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
