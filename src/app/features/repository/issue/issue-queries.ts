import { queryOptions } from '@tanstack/react-query'
import { run as manageComments } from '../../../../routes/functions/repository/issue/manage-issue-comments.functions'
import type { Issue } from '../../../../contexts/repository/contracts/client'
import { repositoryKeys } from '../query-keys'

import type { ManageIssueCommand } from '../../../../contexts/repository/contracts/client.ts'

export type IssueCommand = ManageIssueCommand<{ issueNumber: number }>

async function issueRequest<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  if (!response.ok) throw response
  return response.json()
}

function issuePath(ownerId: string, repositoryId: string, number?: number) {
  const path = `/api/repositories/${encodeURIComponent(ownerId)}/${encodeURIComponent(repositoryId)}/issues`
  return number === undefined ? path : `${path}/${number}`
}

export function issueListOptions(
  subject: string,
  ownerId: string,
  repositoryId: string,
  detailNumber?: number,
) {
  return queryOptions({
    queryKey: [...repositoryKeys.issues(subject, ownerId, repositoryId), detailNumber ?? null],
    queryFn: ({ signal }) =>
      issueRequest<{ issues: Issue[]; canManage: boolean }>(
        `${issuePath(ownerId, repositoryId, detailNumber)}?${new URLSearchParams({ expectedSubject: subject })}`,
        { signal },
      ),
  })
}

/** Existing HTTP commands retain their contract; comment revisions use the source RPC. */
export async function writeIssue(
  subject: string,
  ownerId: string,
  repositoryId: string,
  command: IssueCommand,
) {
  if (
    command.action === 'edit-comment' ||
    command.action === 'delete-comment' ||
    command.action === 'moderate-comment' ||
    command.action === 'add-reaction' ||
    command.action === 'remove-reaction'
  ) {
    const result = await manageComments({
      data: { ...command, expectedSubject: subject, ownerId, repositoryId },
    })
    if (result.status !== 'ok') throw result
    return result
  }
  const path = issuePath(
    ownerId,
    repositoryId,
    command.action === 'create' ? undefined : command.issueNumber,
  )
  const request =
    command.action === 'create'
      ? {
          path,
          method: 'POST',
          body: { title: command.title, body: command.body, requestId: command.requestId },
        }
      : command.action === 'edit'
        ? {
            path,
            method: 'PATCH',
            body: {
              title: command.title,
              body: command.body,
              expectedContentRevision: command.expectedContentRevision,
            },
          }
        : command.action === 'assign'
          ? {
              path,
              method: 'PATCH',
              body: { assigneeId: command.assigneeId, expectedVersion: command.expectedVersion },
            }
          : command.action === 'comment'
            ? {
                path: `${path}/comments`,
                method: 'POST',
                body: { body: command.body, requestId: command.requestId },
              }
            : {
                path,
                method: 'PATCH',
                body: {
                  state: command.action === 'close' ? 'closed' : 'open',
                  state_reason: command.action === 'close' ? command.reason : undefined,
                  expectedVersion: command.expectedVersion,
                },
              }
  return issueRequest<{ status: 'ok'; issue: Issue }>(request.path, {
    method: request.method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...request.body, expectedSubject: subject }),
  })
}
