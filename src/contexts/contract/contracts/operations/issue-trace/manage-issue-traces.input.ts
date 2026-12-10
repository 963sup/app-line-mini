import { resourceFields } from '../../../../../core/resource/input.ts'
export function parseManageIssueTracesInput(input: unknown) {
  const { subject, repositoryId, contractId, itemId, action, issueNumber } = resourceFields(input, [
    'subject',
    'repositoryId',
    'contractId',
    'itemId',
    'action',
    'issueNumber',
  ])
  const number = Number(issueNumber)
  if (
    (action !== 'link' && action !== 'unlink') ||
    !/^[1-9]\d*$/.test(issueNumber) ||
    !Number.isSafeInteger(number)
  )
    throw new Error('無效的追溯操作或 Issue 編號')
  return { subject, repositoryId, contractId, itemId, action, issueNumber: number } as const
}
