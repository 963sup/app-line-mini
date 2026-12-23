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

export type IssueDisplay = Issue & {
  labels?: Array<{ id: string; name: string }>
  milestone?: { number: number; title: string } | null
  assignee?: { login: string } | null
  user?: { login: string } | null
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
      const path = await issuePath(subject, ownerId, repositoryId, detailNumber)
      const query = new URLSearchParams({ expectedSubject: subject })
      const issues: Array<IssueDisplay> = []
      let canManage = true
      for (let page = 1; ; page++) {
        if (detailNumber === undefined) {
          query.set('state', 'all')
          query.set('per_page', '100')
          query.set('page', String(page))
        }
        const response = await requestOk(path + '?' + query.toString(), { signal })
        canManage &&= response.headers.get('x-can-manage-issues') === 'true'
        type Resource = Omit<IssueDisplay, 'comments'> & {
          comments?: number
          discussion?: Issue['comments']
        }
        const body = await response.json()
        const rows: Array<Resource> = detailNumber === undefined ? body : [body]
        for (const { discussion, comments, ...row } of rows)
          issues.push({ ...row, commentCount: comments, comments: discussion })
        if (detailNumber !== undefined || rows.length < 100) break
      }
      return {
        canManage,
        issues: issues.map((issue) => ({
          ...issue,
          timeline: detailNumber === undefined ? [] : timelineRows(issue),
        })),
      }
    },
  })
}
