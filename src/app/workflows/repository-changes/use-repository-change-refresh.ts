import { useQueryClient } from '@tanstack/react-query'
import { browseScope } from '@/app/features/repository/query-keys'
import { useRepository } from '@/app/features/repository'
import { projectKeys } from '@/app/features/project'
import { resourceDirectoryScope } from '@/app/features/account/query-keys'

export function useRepositoryChangeRefresh(subject: string) {
  const client = useQueryClient()
  const { refresh } = useRepository()
  const refreshProjects = () =>
    refresh(
      ...client
        .getQueryCache()
        .findAll({ queryKey: projectKeys.ownerScope(subject) })
        .map((q) => q.queryKey),
    )
  return {
    refreshProjects,
    refreshAfterAccessChange: async () => {
      await Promise.all([
        refreshProjects(),
        refresh(browseScope(subject)),
        refresh(
          ...client
            .getQueryCache()
            .findAll({ queryKey: resourceDirectoryScope(subject) })
            .map((q) => q.queryKey),
        ),
      ])
    },
    // Transfers can affect both ownership trees and their projections for the current session.
    refreshAfterTransfer: () => {
      const affected = client.getQueryCache().findAll({
        predicate: ({ queryKey: [operation, actor] }) => {
          const viewer =
            actor && typeof actor === 'object' && 'subject' in actor ? actor.subject : actor
          return (
            viewer === subject &&
            typeof operation === 'string' &&
            /^(account|repository|project|content|notification)\./.test(operation)
          )
        },
      })
      return refresh(...affected.map((query) => query.queryKey))
    },
  }
}
