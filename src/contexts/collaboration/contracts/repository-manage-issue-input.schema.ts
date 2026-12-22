import { isIssueCloseReason, issueText } from '../domain/repository-issue.aggregate.ts'
import { expectedActor, resourceFields } from '../../../core/resource/resource-input.core.ts'
import type { ManageIssueCommand } from '../ports/inbound/repository-manage-issue.in-port.ts'

import { parseIssueResource } from './repository-issue-resource.schema.ts'
import type { IssueResource } from './repository-issue-resource.schema.ts'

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
      ...('sourceBlock' in fields
        ? {
            sourceBlock: resourceFields(fields.sourceBlock, [
              'branch',
              'commitId',
              'documentId',
              'blockId',
            ]),
          }
        : {}),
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
  if ('title' in fields || 'expectedContentRevision' in fields || 'body' in fields) {
    if (['state', 'state_reason', 'assigneeId', 'expectedVersion'].some((field) => field in fields))
      throw new Error('Issue content and lifecycle are separate commands')
    const expectedContentRevision = fields.expectedContentRevision
    if (
      typeof expectedContentRevision !== 'number' ||
      !Number.isSafeInteger(expectedContentRevision) ||
      expectedContentRevision < 1
    )
      throw new Error('需要有效的 Issue 內容版次')
    const title = resourceFields(input, ['title']).title.trim()
    return {
      ...actor,
      issueNumber,
      action: 'edit',
      expectedContentRevision,
      title,
      body: issueText(fields.body, false),
    }
  }
  const { expectedVersion } = fields
  if (
    typeof expectedVersion !== 'number' ||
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
  if (fields.state === 'closed' && isIssueCloseReason(reason)) {
    if ('duplicate_issue_id' in fields) {
      if (
        reason !== 'duplicate' ||
        typeof fields.duplicate_issue_id !== 'string' ||
        !fields.duplicate_issue_id ||
        fields.duplicate_issue_id.includes('/')
      )
        throw Error('Invalid duplicate')
      return { ...base, action: 'close', reason, duplicateIssueId: fields.duplicate_issue_id }
    }
    return { ...base, action: 'close', reason }
  }
  throw new Error('無效的 Issue 操作')
}
