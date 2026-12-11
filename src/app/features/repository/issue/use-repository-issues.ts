import { useQuery } from '@tanstack/react-query'
import { issueListOptions } from './issue-queries'

/** Reuses the same authorized issue query as the repository feature. */
export function useRepositoryIssues(subject: string, ownerId: string, repositoryId: string) {
  return useQuery(issueListOptions(subject, ownerId, repositoryId))
}
