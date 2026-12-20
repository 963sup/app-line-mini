import { parseResourceNumber } from '../../../core/resource/resource-location.core.ts'
import { resourceFields } from '../../../core/resource/resource-input.core.ts'

export function parseManageIssueRelationsInput(input: unknown) {
  const { subject, repositoryId, sourceId, kind, action, targetRepositoryId, targetNumber } =
    resourceFields(input, [
      'subject',
      'repositoryId',
      'sourceId',
      'kind',
      'action',
      'targetRepositoryId',
      'targetNumber',
    ])
  if (kind !== 'sub-issue' && kind !== 'blocks') throw new Error('無效關係')
  if (action !== 'link' && action !== 'unlink' && !(kind === 'sub-issue' && action === 'reparent'))
    throw new Error('無效操作')
  let newParent
  if (action === 'reparent') {
    if (!input || typeof input !== 'object' || !('newParent' in input))
      throw new Error('缺少新父項')
    const candidate = input.newParent
    const { repositoryId: inputRepositoryId, number } = resourceFields(candidate, [
      'repositoryId',
      'number',
    ])
    const owner =
      candidate && typeof candidate === 'object' && 'ownerId' in candidate
        ? resourceFields(candidate, ['ownerId'])
        : {}
    const parentNumber = parseResourceNumber(number)
    if (parentNumber === undefined) throw new Error('無效父項編號')
    newParent = { repositoryId: inputRepositoryId, number: parentNumber, ...owner }
  }
  const parsedTarget = parseResourceNumber(targetNumber)
  if (parsedTarget === undefined) throw new Error('無效 Issue 編號')
  const target =
    input && typeof input === 'object' && 'targetOwnerId' in input
      ? resourceFields(input, ['targetOwnerId'])
      : {}
  return {
    ...target,
    newParent,
    subject,
    repositoryId,
    sourceId,
    kind,
    action,
    targetRepositoryId,
    targetNumber: parsedTarget,
  } as const
}
