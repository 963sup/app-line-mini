import { issueText } from '../../../domain/issue/issue.ts'
import { expectedActor, resourceFields } from '../../../../../core/resource/input.ts'
import type { ManageIssueCommand } from '../../../application/commands/issue/manage-issue.ts'

import { parseIssueResource, type IssueResource } from './issue-resource.ts'

export function parseManageIssueInput(
  input: unknown,
  resource: IssueResource & { comments?: boolean },
): ManageIssueCommand<{ issueNumber: number }> & {
  ownerId: string
  repositoryId: string
  expectedSubject?: string
} {
  const fields = Object(input) as Record<string, unknown>
  if (['action', 'id', 'ownerId', 'repositoryId', 'issueNumber'].some((field) => field in fields))
    throw new Error('Issue 操作與資源由路徑及方法決定')
  const { ownerId, repositoryId, issueNumber } = parseIssueResource(resource)
  const actor = { ...expectedActor(input), ownerId, repositoryId }
  if (issueNumber === undefined) {
    const { title, requestId } = resourceFields(input, ['title', 'requestId'])
    return {
      ...actor,
      action: 'create',
      requestId,
      title: title.trim(),
      ...(input && typeof input === 'object' && 'body' in input
        ? { body: issueText(input.body, false) }
        : {}),
    }
  }
  if (resource.comments)
    return {
      ...actor,
      action: 'comment',
      issueNumber,
      requestId: resourceFields(input, ['requestId']).requestId,
      body: issueText(fields.body, true),
    }
  const expectedVersion = Number(fields.expectedVersion)
  if (
    typeof fields.expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    throw new Error('需要有效的 Issue 版本')
  }
  const base = { ...actor, issueNumber, expectedVersion }
  if ('assigneeId' in fields && 'state' in fields) throw new Error('無效的 Issue 操作')
  if (fields.state === 'open') return { ...base, action: 'reopen' }
  if ('assigneeId' in fields)
    return {
      ...base,
      action: 'assign',
      assigneeId:
        fields.assigneeId === null ? null : resourceFields(input, ['assigneeId']).assigneeId,
    }
  const reason = fields.state_reason ?? 'completed'
  if (
    fields.state === 'closed' &&
    (reason === 'completed' || reason === 'not_planned' || reason === 'duplicate')
  ) {
    return { ...base, action: 'close', reason }
  }
  throw new Error('無效的 Issue 操作')
}
