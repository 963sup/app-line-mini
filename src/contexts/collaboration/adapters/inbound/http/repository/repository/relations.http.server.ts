import { listAssigneesContract } from '../../../../../contracts/repository-relation-list-assignees.contract.ts'
import { listTeamsContract } from '../../../../../contracts/repository-relation-list-teams.contract.ts'
import { listEventsContract } from '../../../../../contracts/repository-relation-list-events.contract.ts'
import { listIssueEventsContract } from '../../../../../contracts/repository-relation-list-issue-events.contract.ts'
import { readLanguagesContract } from '../../../../../contracts/repository-relation-read-languages.contract.ts'
import { readArchiveContract } from '../../../../../contracts/repository-relation-read-archive.contract.ts'
import { readTarArchiveContract } from '../../../../../contracts/repository-relation-read-tar-archive.contract.ts'
import { mergeBranchesContract } from '../../../../../contracts/repository-relation-merge-branches.contract.ts'
import { listNotificationsContract } from '../../../../../contracts/repository-relation-list-notifications.contract.ts'
import { readSubscriptionContract } from '../../../../../contracts/repository-relation-read-subscription.contract.ts'
import { updateSubscriptionContract } from '../../../../../contracts/repository-relation-update-subscription.contract.ts'
import { deleteSubscriptionContract } from '../../../../../contracts/repository-relation-delete-subscription.contract.ts'
import { listDownloadsContract } from '../../../../../contracts/repository-relation-list-downloads.contract.ts'
import { listRevisionCommentsContract } from '../../../../../contracts/repository-relation-list-revision-comments.contract.ts'
import { listCommitCommentsContract } from '../../../../../contracts/repository-relation-list-commit-comments.contract.ts'
import { createCommitCommentContract } from '../../../../../contracts/repository-relation-create-commit-comment.contract.ts'
import { listStatusesContract } from '../../../../../contracts/repository-relation-list-statuses.contract.ts'
import { createStatusContract } from '../../../../../contracts/repository-relation-create-status.contract.ts'
import { listHooksContract } from '../../../../../contracts/repository-relation-list-hooks.contract.ts'
import { createHookContract } from '../../../../../contracts/repository-relation-create-hook.contract.ts'
import { listDeploymentsContract } from '../../../../../contracts/repository-relation-list-deployments.contract.ts'
import { createDeploymentContract } from '../../../../../contracts/repository-relation-create-deployment.contract.ts'
import { listReleasesContract } from '../../../../../contracts/repository-relation-list-releases.contract.ts'
import { createReleaseContract } from '../../../../../contracts/repository-relation-create-release.contract.ts'
import * as v from 'valibot'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { markNotificationsReadContract } from '../../../../../contracts/repository-relation-mark-notifications-read.contract.ts'
import {
  markNotificationsReadForActor,
  publicationsForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { resolveRepositoryAddress } from './resolve-repository.http.server.ts'
import type { RepositoryRoute } from './resolve-repository.http.server.ts'
import {
  createCommitCommentResult,
  createDeploymentResult,
  createHookResult,
  createReleaseResult,
  createStatusResult,
  deleteSubscriptionResult,
  listAssigneesResult,
  listCommitCommentsResult,
  listDeploymentsResult,
  listDownloadsResult,
  listEventsResult,
  listHooksResult,
  listIssueEventsResult,
  listNotificationsResult,
  listReleasesResult,
  listRevisionCommentsResult,
  listStatusesResult,
  listTeamsResult,
  mergeBranchesResult,
  readArchiveResult,
  readLanguagesResult,
  readSubscriptionResult,
  relationInput,
  renderRelation,
  updateSubscriptionResult,
} from './relation-results.http.server.ts'

export async function listAssignees({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listAssigneesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listAssigneesResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listAssigneesContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listTeams({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listTeamsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listTeamsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listTeamsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listEvents({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listEventsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listEventsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listEventsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listIssueEvents({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listIssueEventsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listIssueEventsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listIssueEventsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function readLanguages({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    readLanguagesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return readLanguagesResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(readLanguagesContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
    undefined,
    undefined,
    renderRelation,
  )
}

export async function readArchive({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { ref: string }
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    readArchiveContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return readArchiveResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(readArchiveContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, { ref: route.ref }),
    undefined,
    undefined,
    renderRelation,
  )
}

export async function readTarArchive({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { ref: string }
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    readTarArchiveContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return readArchiveResult(actor, scope, input, request, result.address, 'tarball')
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(readTarArchiveContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, { ref: route.ref }),
    undefined,
    undefined,
    renderRelation,
  )
}

export async function mergeBranches({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    mergeBranchesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return mergeBranchesResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(mergeBranchesContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

/** Mark this recipient's visible notices through the requested timestamp. */
export async function markNotificationsRead({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const now = Date.now()
  return contractJsonEndpoint(
    request,
    markNotificationsReadContract,
    (input) =>
      httpResult(
        withPrincipal(request, input, (actor) =>
          markNotificationsReadForActor(
            actor,
            result.scope,
            input.last_read_at ? Math.min(now, Date.parse(input.last_read_at)) : now,
          ),
        ),
      ),
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listNotifications({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listNotificationsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listNotificationsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listNotificationsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function readSubscription({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    readSubscriptionContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return readSubscriptionResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(readSubscriptionContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function updateSubscription({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    updateSubscriptionContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return updateSubscriptionResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(updateSubscriptionContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function deleteSubscription({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    deleteSubscriptionContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return deleteSubscriptionResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(deleteSubscriptionContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listDownloads({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listDownloadsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listDownloadsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listDownloadsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listCommitComments({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listCommitCommentsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listCommitCommentsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listCommitCommentsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listRevisionComments({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { commit_sha: string }
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listRevisionCommentsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listRevisionCommentsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listRevisionCommentsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, { commit_sha: route.commit_sha }),
  )
}

export async function createCommitComment({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { commit_sha: string }
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    createCommitCommentContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return createCommitCommentResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(createCommitCommentContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, { commit_sha: route.commit_sha }),
  )
}

export async function listStatuses({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { ref: string }
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listStatusesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listStatusesResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listStatusesContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, { ref: route.ref }),
  )
}

export async function createStatus({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { sha: string }
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    createStatusContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return createStatusResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(createStatusContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, { sha: route.sha }),
  )
}

export async function listHooks({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listHooksContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listHooksResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listHooksContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function createHook({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    createHookContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return createHookResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(createHookContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listDeployments({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listDeploymentsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listDeploymentsResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listDeploymentsContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function createDeployment({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    createDeploymentContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return createDeploymentResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(createDeploymentContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function listReleases({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    listReleasesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return listReleasesResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listReleasesContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}

export async function createRelease({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const result = await resolveRepositoryAddress(request, route)
  if (result instanceof Response) return result
  const scope = { ownerId: result.scope.ownerId, repositoryId: result.scope.repositoryId }
  return contractJsonEndpoint(
    request,
    createReleaseContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const gate = await publicationsForActor(actor, scope, 'scope')
          if (gate.status !== 'ok') return gate
          return createReleaseResult(actor, scope, input, request, result.address)
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(createReleaseContract.output, value.data)
    },
    { limit: 422 },
    (body) => relationInput(request, body, {}),
  )
}
