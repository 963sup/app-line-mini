import { resourceFields } from '../../../core/resource/resource-input.core.ts'
import { milestoneTitleAndDate } from '../domain/repository-milestone.model.ts'
import type { MilestoneWrite } from '../application/repository-manage-milestones.out-port.ts'

export function parseManageMilestonesInput(
  input: unknown,
): MilestoneWrite & { subject: string; repositoryId: string } {
  const { subject, repositoryId, id, action } = resourceFields(input, [
    'subject',
    'repositoryId',
    'id',
    'action',
  ])
  if (
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) ||
    !input ||
    typeof input !== 'object'
  )
    throw new Error('無效里程碑')
  const scope = { subject, repositoryId, id }
  if (action === 'unassign') return { ...scope, action, ...resourceFields(input, ['issueId']) }
  if (action === 'assign') {
    const previousId = 'previousId' in input ? input.previousId : undefined
    if (previousId !== null && typeof previousId !== 'string') throw new Error('缺少原里程碑')
    return { ...scope, action, previousId, ...resourceFields(input, ['issueId']) }
  }
  if (
    !('version' in input) ||
    typeof input.version !== 'number' ||
    !Number.isSafeInteger(input.version) ||
    input.version < (action === 'create' ? 0 : 1)
  )
    throw new Error('無效版本')
  const version = input.version
  if (action === 'delete' || action === 'close' || action === 'reopen')
    return { ...scope, action, version }
  if ((action !== 'create' && action !== 'edit') || (action === 'create' && version !== 0))
    throw new Error('無效操作')
  const { title } = resourceFields(input, ['title'])
  const description = 'description' in input ? input.description : ''
  const dueOn = 'dueOn' in input ? input.dueOn : null
  if (
    title.length > 256 ||
    typeof description !== 'string' ||
    description.length > 2048 ||
    (dueOn !== null && typeof dueOn !== 'string')
  )
    throw new Error('無效里程碑內容')
  return {
    ...scope,
    action,
    version,
    description,
    title: milestoneTitleAndDate(title, dueOn ?? undefined).title,
    dueOn,
  }
}
