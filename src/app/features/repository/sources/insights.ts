import type { VersionScope } from '../../../../contexts/repository/contracts/client'
import { repositoryKeys } from '../query-keys'
import { run as read } from '../../../../routes/functions/repository/insights/read-source-insights.functions'
import { queryOptions } from '@tanstack/react-query'

export type Section = 'community' | 'traffic' | 'dependency' | 'actions'
export function sourceInsightOptions(scope: VersionScope, section: Section) {
  return queryOptions({
    queryKey: repositoryKeys.insight(scope.subject, scope.ownerId, scope.repositoryId, section),
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, section }, signal })
      if (result.status !== 'ok') throw result
      if (result.section !== section) throw new Error('Unexpected insight projection')
      return result
    },
  })
}
