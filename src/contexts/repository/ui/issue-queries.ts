import { queryOptions } from '@tanstack/react-query'
import type { Issue } from '../contracts/index'
import { repositoryKeys } from './query-keys'

export type IssueCommand =
  | { action: 'create'; title: string; requestId: string }
  | ({ id: string; expectedVersion: number } & (
      | { action: 'reopen' }
      | { action: 'close'; reason: NonNullable<Issue['closeReason']> }
      | { action: 'assign'; assigneeId: string | null }
    ))

async function privatePost<T>(path: string, body: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} ${response.statusText}`.trim())
  return response.json()
}

export function issueListOptions(subject: string, ownerId: string, repositoryId: string) {
  return queryOptions({
    queryKey: repositoryKeys.issues(subject, ownerId, repositoryId),
    queryFn: ({ signal }) =>
      privatePost<{ issues: Issue[]; canManage: boolean }>(
        '/api/repository/list-issues',
        { repositoryId, expectedSubject: subject },
        signal,
      ),
  })
}

export function writeIssue(subject: string, repositoryId: string, command: IssueCommand) {
  return privatePost('/api/repository/manage-issue', {
    ...command,
    repositoryId,
    expectedSubject: subject,
  })
}
