import { useQueryClient } from '@tanstack/react-query'
import { browseScope } from '@/app/features/repository/query-keys'
import { projectKeys } from '@/app/features/project'
import { resourceDirectoryScope } from '@/app/features/account/query-keys'

export function useRepositoryChangeRefresh(subject: string) {
  const client = useQueryClient()
  const refreshProjects = () =>
    client.invalidateQueries({ queryKey: projectKeys.ownerScope(subject) })
  return {
    refreshProjects,
    refreshAfterAccessChange: async () => {
      await Promise.all([
        refreshProjects(),
        client.invalidateQueries({ queryKey: browseScope(subject) }),
        client.invalidateQueries({ queryKey: resourceDirectoryScope(subject) }),
      ])
    },
    // Transfers can affect both ownership trees and their projections for the current session.
    refreshAfterTransfer: () => client.invalidateQueries(),
  }
}
