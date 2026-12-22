import { issuePath, issueRequest } from '../sources/repository-issue-requests.model'
import { run as manageComments } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/issue/manage-issue-comments.functions'
import type {
  Issue,
  ManageIssueCommand,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'

export type IssueCommand = ManageIssueCommand<{ issueNumber: number }>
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
  const path = await issuePath(
    subject,
    ownerId,
    repositoryId,
    command.action === 'create' ? undefined : command.issueNumber,
  )
  const request =
    command.action === 'create'
      ? {
          path,
          method: 'POST',
          body: {
            title: command.title,
            body: command.body,
            requestId: command.requestId,
            sourceBlock: command.sourceBlock,
          },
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
  const init = {
    method: request.method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...request.body, expectedSubject: subject }),
  }
  if (command.action === 'comment')
    return issueRequest<{ status: 'ok'; id: string }>(request.path, init)
  const issue = await issueRequest<Issue>(request.path, init)
  return { status: 'ok' as const, issue }
}
