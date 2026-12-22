import { repositoryApiRoot } from './repository-api-root.model'
import { requestOk } from '../../../../../infrastructure/http/request/http-json-client.browser'
import { timelineRows } from '../views/repository-issue-timeline.model'
import { queryOptions } from '@tanstack/react-query'
import type { Issue } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { repositoryKeys } from '../repository-query-keys.model'

export async function issueRequest<T>(path: string, init: RequestInit): Promise<T> {
  const response = await requestOk(path, init)
  return response.json()
}

export async function issuePath(
  subject: string,
  ownerId: string,
  repositoryId: string,
  number?: number,
) {
  const path = (await repositoryApiRoot(subject, ownerId, repositoryId)) + '/issues'
  return number === undefined ? path : `${path}/${number}`
}

export function issueListOptions(
  subject: string,
  ownerId: string,
  repositoryId: string,
  detailNumber?: number,
) {
  return queryOptions({
    queryKey: repositoryKeys.issueView(subject, ownerId, repositoryId, detailNumber),
    queryFn: async ({ signal }) => {
      const result = await issueRequest<{ issues: Array<Issue>; canManage: boolean }>(
        `${await issuePath(subject, ownerId, repositoryId, detailNumber)}?${new URLSearchParams({ expectedSubject: subject })}`,
        { signal },
      )
      return {
        ...result,
        issues: result.issues.map((issue) => ({
          ...issue,
          timeline: detailNumber === undefined ? [] : timelineRows(issue),
        })),
      }
    },
  })
}
