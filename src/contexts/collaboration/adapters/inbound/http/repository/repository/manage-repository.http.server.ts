import {
  repositoryIdentity,
  repositoryOwner,
} from '../../../../../contracts/repository-projection.schema.ts'
import {
  manageRepositoryContract,
  repositoryPatch,
  repositoryTarget,
} from '../../../../../contracts/repository-manage-repository.contract.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import {
  manageRepositoryForActor,
  manageVersionControlForActor,
  readAddressForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'

import { resolveRepositoryRoute } from './resolve-repository.http.server.ts'
import type { RepositoryRoute } from './resolve-repository.http.server.ts'
import { deleteRepositoryContract } from '../../../../../contracts/repository-delete-repository.contract.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'

type RouteRequest = { request: Request; params: RepositoryRoute }
export async function PATCH({ request, params }: RouteRequest) {
  const resource = await resolveRepositoryRoute(request, params)
  if (resource instanceof Response) return resource
  return contractJsonEndpoint(
    request,
    manageRepositoryContract,
    async (data) => {
      return httpResult(
        withPrincipal(request, data, async (actor, command) => {
          const result =
            command.action === 'set-template' || command.action === 'set-default-branch'
              ? await manageVersionControlForActor(actor, {
                  ...command,
                  ...resource,
                  subject: actor.subject,
                })
              : await manageRepositoryForActor(actor, command)
          if (result.status !== 'ok') return result
          const snapshot = await readAddressForActor(actor, {
            owner: params.owner,
            repo: command.action === 'rename' ? command.name : params.repo,
          })
          if (snapshot.status !== 'ok' || snapshot.id !== resource.repositoryId)
            return { status: 'conflict' } as const
          return {
            ...snapshot,
            ...repositoryIdentity(
              snapshot.id,
              repositoryOwner(request, snapshot.owner.id, snapshot.owner.login),
              snapshot.name,
            ),
          }
        }),
      )
    },
    { limit: 422 },
    (body) => ({ ...repositoryPatch(body), ...repositoryTarget(resource) }),
  )
}
export async function DELETE({ request, params }: RouteRequest) {
  const resource = await resolveRepositoryRoute(request, params)
  if (resource instanceof Response) return resource
  return contractJsonEndpoint(
    request,
    deleteRepositoryContract,
    (data) => httpResult(withPrincipal(request, data, manageRepositoryForActor)),
    {},
    (body) => {
      if (!isInputRecord(body) || Object.keys(body).some((key) => key !== 'expectedVersion'))
        throw Error('Unexpected delete fields')
      return { action: 'delete', target: { ...repositoryTarget(resource), ...body } }
    },
  )
}
