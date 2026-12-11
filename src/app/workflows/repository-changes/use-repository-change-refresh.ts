import { useQueryClient } from '@tanstack/react-query'
import { projectKeys } from '@/app/features/project'
import { exploreScope } from '@/app/features/explore'

export function useRepositoryChangeRefresh(subject: string) {
  const client = useQueryClient()
  const refreshProjects = () =>
    client.invalidateQueries({ queryKey: projectKeys.ownerScope(subject) })
  return {
    refreshProjects,
    async refreshAfterAccessChange() {
      await Promise.all([
        refreshProjects(),
        client.invalidateQueries({ queryKey: exploreScope(subject) }),
      ])
    },
    // Transfers can affect both ownership trees and their projections for the current session.
    refreshAfterTransfer: () => client.invalidateQueries(),
  }
}
