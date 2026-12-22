import { removeCollaboratorContract } from '../../../../../contracts/repository-access-remove-collaborator.contract.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { removalPrecondition } from '../../../../../../../infrastructure/http/request/http-removal-precondition.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  resolveUsernameForActor,
  slugsForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { manageAccessForActor } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'

import { addCollaboratorContract } from '../../../../../contracts/repository-access-add-collaborator.contract.ts'
import { checkCollaboratorContract } from '../../../../../contracts/repository-access-check-collaborator.contract.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import type { Principal } from '../../../../../../../core/identity/identity-principal.core.ts'

type Address = { owner: string; repo: string; username: string }
type Route = { request: Request; params: Address }
const missing = { status: 'not-found' } as const
async function target(actor: Principal, input: Address) {
  const user = await resolveUsernameForActor(actor, {
    subject: actor.subject,
    username: input.username,
  })
  if (user.status !== 'current' || user.target.kind !== 'User') return
  const repo = await slugsForActor(actor, {
    subject: actor.subject,
    collection: 'Repository',
    action: 'resolve',
    username: input.owner,
    slug: input.repo,
  })
  if (repo.status !== 'ok' || repo.username !== input.owner || repo.slug !== input.repo) return

  return { ownerId: repo.ownerId, repositoryId: repo.id, uid: user.target.id }
}
/** @publicHttpRoute /api/repos/$owner/$repo/collaborators/$username */
export function checkCollaborator({ request, params }: Route) {
  return contractJsonEndpoint(
    request,
    checkCollaboratorContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const address = await target(actor, input)
          if (!address) return missing
          const { ownerId, repositoryId, uid } = address
          const result = await manageAccessForActor(actor, {
            ownerId,
            repositoryId,
            action: 'inspect-direct',
          })
          if (result.status !== 'ok') return result
          return 'collaborators' in result && result.collaborators?.includes(uid)
            ? ({ status: 'ok' } as const)
            : missing
        }),
      ),
    {},
    () => params,
  )
}
export function addCollaborator({ request, params }: Route) {
  return contractJsonEndpoint(
    request,
    addCollaboratorContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const address = await target(actor, input)
          if (!address) return missing
          const permission = input.permission
          return manageAccessForActor(actor, {
            ...address,
            version: input.expectedVersion,
            action: 'set-role',
            role: permission === 'push' ? 'write' : permission === 'pull' ? 'read' : permission,
          })
        }),
      ),
    {},
    (body) => {
      if (!isInputRecord(body) || Object.keys(body).some((key) => key !== 'permission'))
        throw Error('Only permission may be supplied')
      return { ...params, ...body, expectedVersion: removalPrecondition(request, {}) }
    },
  )
}
export function removeCollaborator({ request, params }: Route) {
  return contractJsonEndpoint(
    request,
    removeCollaboratorContract,
    (data) =>
      httpResult(
        withPrincipal(request, data, async (actor, input) => {
          const address = await target(actor, input)
          if (!address) return missing
          return manageAccessForActor(actor, {
            ...address,
            version: input.expectedVersion,
            action: 'remove-collaborator',
          })
        }),
      ),
    {},
    (body) => ({ ...params, expectedVersion: removalPrecondition(request, body) }),
  )
}
