import { expectedActor, resourceFields } from '../../../../integrations/http/operation.ts'
import type { Command } from '../../application/commands/manage-issue.ts'

export function parse(
  input: unknown,
): Command & { repositoryId: string; expectedSubject?: string } {
  const { action, repositoryId } = resourceFields(input, ['action', 'repositoryId'])
  const actor = expectedActor(input)
  if (action === 'create') {
    const { title, requestId } = resourceFields(input, ['title', 'requestId'])
    return { ...actor, action, repositoryId, requestId, title: title.trim() }
  }
  const { id } = resourceFields(input, ['id'])
  const fields = input as Record<string, unknown>
  const expectedVersion = Number(fields.expectedVersion)
  if (
    typeof fields.expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    throw new Error('需要有效的 Issue 版本')
  }
  const base = { ...actor, id, repositoryId, expectedVersion }
  if (action === 'reopen') return { ...base, action }
  if (action === 'assign')
    return {
      ...base,
      action,
      assigneeId:
        fields.assigneeId === null ? null : resourceFields(input, ['assigneeId']).assigneeId,
    }
  const reason = fields.reason
  if (
    action === 'close' &&
    (reason === 'completed' || reason === 'not_planned' || reason === 'duplicate')
  ) {
    return { ...base, action, reason }
  }
  throw new Error('無效的 Issue 操作')
}
