import { resourceFields } from '../../../../integrations/http/operation.ts'
import type { Command } from '../../application/commands/manage-issue-items.ts'

export function parse(input: unknown): Command & { projectId: string } {
  const { projectId, action } = resourceFields(input, ['projectId', 'action'])
  if (action === 'add') return { projectId, action, ...resourceFields(input, ['issueId']) }
  if (action === 'remove') return { projectId, action, ...resourceFields(input, ['itemId']) }
  throw new Error('無效的收錄操作')
}
