import {
  publicUsernamesForActor,
  resolveUsernameForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { commentProjection, issueActors, issueResource } from './issue-resource.http.server.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { issueOperation } from '../../../../../../../bootstrap/operations/issue/issue-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { createIssueContract } from '../../../../../contracts/repository-issue-create-issue.contract.ts'
import { commentIssueContract } from '../../../../../contracts/repository-issue-comment-issue.contract.ts'
import { updateIssueContract } from '../../../../../contracts/repository-issue-update-issue.contract.ts'

type IssueRequest = {
  request: Request & { waitUntil?: (work: Promise<unknown>) => void }
  params: RepositoryRoute & { issue_number?: string }
}

export async function createIssue({ request, params: route }: IssueRequest) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    createIssueContract,
    async (data) => {
      const result = await httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const execute = issueOperation(request)
          if (input.action !== 'create' || !('initialLogin' in input)) return execute(actor, input)
          const { initialLogin, ...command } = input
          if (!initialLogin) return execute(actor, command)
          const name = await resolveUsernameForActor(actor, {
            subject: actor.subject,
            username: initialLogin,
          })
          if (name.status !== 'current' || name.target.kind !== 'User')
            return { status: 'not-found' } as const
          return execute(actor, { ...command, initialAssigneeId: name.target.id })
        }),
      )
      if (result.status !== 'ok') return result
      return {
        status: 'ok' as const,
        ...issueResource(request, route, result.issue, await issueActors(request, [result.issue])),
      }
    },
    {},
    (body) => ({ resource: params, body }),
  )
}

export async function commentOnIssue({ request, params: route }: IssueRequest) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    commentIssueContract,
    async (data) => {
      return httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const result = await issueOperation(request)(actor, input)
          if (result.status !== 'ok') return result
          const row = result.issue.comments?.find((item) => !item.deleted && !item.moderated)
          if (!row) return { status: 'not-found' as const, message: 'Not Found' }
          return {
            status: 'ok' as const,
            ...commentProjection(
              request,
              route,
              result.issue.number,
              row,
              (await publicUsernamesForActor(actor, [row.authorId])).get(row.authorId),
            ),
          }
        }),
      )
    },
    {},
    (body) => ({ resource: params, body }),
  )
}

export async function updateIssue({ request, params: route }: IssueRequest) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    issueNumber: route.issue_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    updateIssueContract,
    async (data) => {
      const result = await httpResult(
        withPrincipal(request, data, async (actor, command) => {
          const execute = issueOperation(request)
          if (command.action !== 'assign-login') return execute(actor, command)
          const { loginName, ...scope } = command
          if (loginName === null)
            return execute(actor, { ...scope, action: 'assign', assigneeId: null })
          const resolved = await resolveUsernameForActor(actor, {
            subject: actor.subject,
            username: loginName,
          })
          if (resolved.status !== 'current' || resolved.target.kind !== 'User')
            return { status: 'not-found' as const }
          return execute(actor, { ...scope, action: 'assign', assigneeId: resolved.target.id })
        }),
      )
      if (result.status !== 'ok') return result
      return {
        status: 'ok' as const,
        ...issueResource(request, route, result.issue, await issueActors(request, [result.issue])),
      }
    },
    {},
    (body) => ({ resource: params, body }),
  )
}
