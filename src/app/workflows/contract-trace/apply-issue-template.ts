import type { QueryClient } from '@tanstack/react-query'
import {
  changeContractItemIssueTrace,
  contractKeys,
  type ContractItemTraceScope,
} from '@/app/features/contract'
import { repositoryKeys, writeIssue } from '@/app/features/repository'

export async function applyIssueTemplateToContractItem(
  cache: QueryClient,
  scope: ContractItemTraceScope & { ownerId: string },
  template: { id: string; titles: readonly string[] },
) {
  const { ownerId, ...traceScope } = scope
  const { subject, repositoryId, contractId, itemId } = traceScope
  try {
    for (const [index, title] of template.titles.entries()) {
      const requestId = [contractId, itemId, template.id, index].join(':')
      const { issue } = await writeIssue(subject, ownerId, repositoryId, {
        action: 'create',
        title,
        requestId,
      })
      await changeContractItemIssueTrace(traceScope, {
        action: 'link',
        issueNumber: String(issue.number),
      })
    }
  } finally {
    await Promise.all([
      cache.invalidateQueries({ queryKey: contractKeys.detail(subject, repositoryId, contractId) }),
      cache.invalidateQueries({ queryKey: repositoryKeys.issueActor(subject) }),
    ])
  }
}
