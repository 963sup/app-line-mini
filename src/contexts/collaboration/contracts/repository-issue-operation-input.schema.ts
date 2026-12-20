import * as v from 'valibot'
import { expectedActor, resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { parseIssueResource } from './repository-issue-resource.schema.ts'
import { parseManageIssueInput } from './repository-manage-issue-input.schema.ts'

const resource = v.object({
  ownerId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
  issueNumber: v.optional(v.string()),
})
const envelope = v.object({ resource, body: v.unknown() })

/** Route-supplied addresses remain separate from untrusted request fields. */
export function issueCommandInput(
  action: 'create' | 'comment' | 'assign' | 'close' | 'reopen' | 'edit',
) {
  return v.pipe(
    envelope,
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
