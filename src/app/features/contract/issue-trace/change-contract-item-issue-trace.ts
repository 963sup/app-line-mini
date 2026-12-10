import { run } from '@/routes/functions/contract/issue-trace/manage-issue-traces.functions'

export type ContractItemTraceScope = {
  subject: string
  repositoryId: string
  contractId: string
  itemId: string
}

export async function changeContractItemIssueTrace(
  scope: ContractItemTraceScope,
  command: { action: 'link' | 'unlink'; issueNumber: string },
) {
  const result = await run({ data: { ...scope, ...command } })
  if (result.status !== 'ok') throw result
}
