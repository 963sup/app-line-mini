import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { createRepositoryContract } from '../../../../../contracts/repository-create-repository.contract.ts'
import {
  directoryPage,
  listRepositoriesContract,
} from '../../../../../contracts/repository-list-repositories.contract.ts'
import {
  createRepository,
  listRepositoriesForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'

import { resolveUsernameForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { privateJson } from '../../../../../../../infrastructure/http/response/http-private-json.server.ts'
import { listPersonalRepositoriesContract } from '../../../../../contracts/repository-list-personal-repositories.contract.ts'
import { listOrganizationRepositoriesContract } from '../../../../../contracts/repository-list-organization-repositories.contract.ts'
import { createOrganizationRepositoryContract } from '../../../../../contracts/repository-create-organization-repository.contract.ts'

function projectPage(
  result:
    | Awaited<ReturnType<typeof listRepositoriesForActor>>
    | { status: 'unauthenticated' | 'forbidden' },
  data: { ownerId: string; page: number; per_page: number; direction: 'asc' | 'desc' },
) {
  if (result.status !== 'ok')
    return {
      ...result,
      message: result.status === 'forbidden' ? 'Forbidden' : 'Requires authentication',
    }
  return directoryPage(result.repositories, data)
}
function directoryQuery(request: Request, ownerId: string, personal = false) {
  const params = new URL(request.url).searchParams
  if (
    new Set(params.keys()).size !== params.size ||
    [...params.keys()].some(
      (key) =>
        ![
          'sort',
          'direction',
          'per_page',
          'page',
          'type',
          ...(personal ? ['visibility', 'affiliation', 'since', 'before'] : []),
        ].includes(key),
    )
  )
    return null
  return { ...Object.fromEntries(params), ownerId }
}
async function owner(request: Request, username: string, kind: 'User' | 'Organization') {
  const result = await withPrincipal(request, {}, (actor) =>
    resolveUsernameForActor(actor, { subject: actor.subject, username }),
  )
  if (result.status === 'unauthenticated')
    return privateJson({ status: result.status, message: 'Requires authentication' }, 401)
  if (result.status === 'forbidden')
    return privateJson({ status: result.status, message: 'Forbidden' }, 403)
  if (!('target' in result) || result.target.kind !== kind || result.status !== 'current')
    return privateJson({ status: 'not-found', message: 'Not Found' }, 404)
  return result.target.id
}
type OrganizationRequest = { request: Request; params: { org: string } }
export async function listUserRepositories({
  request,
  params,
}: {
  request: Request
  params: { username: string }
}) {
  const ownerId = await owner(request, params.username, 'User')
  if (ownerId instanceof Response) return ownerId
  return contractJsonEndpoint(
    request,
    listRepositoriesContract,
    (data) => withPrincipal(request, data, listRepositoriesForActor),
    {},
    () => directoryQuery(request, ownerId),
    projectPage,
  )
}
export async function listOrganizationRepositories({ request, params }: OrganizationRequest) {
  const ownerId = await owner(request, params.org, 'Organization')
  if (ownerId instanceof Response) return ownerId
  return contractJsonEndpoint(
    request,
    listOrganizationRepositoriesContract,
    (data) => withPrincipal(request, data, listRepositoriesForActor),
    {},
    () => directoryQuery(request, ownerId),
    projectPage,
  )
}
export async function listPersonalRepositories({ request }: { request: Request }) {
  const actor = await withPrincipal(request, {}, (principal) => principal)
  if (!('subject' in actor))
    return privateJson(
      { status: actor.status, message: 'Authentication failed' },
      actor.status === 'forbidden' ? 403 : 401,
    )
  return contractJsonEndpoint(
    request,
    listPersonalRepositoriesContract,
    (data) => withPrincipal(request, data, listRepositoriesForActor),
    {},
    () => directoryQuery(request, actor.subject, true),
    projectPage,
  )
}
export function createPersonalRepository({ request }: { request: Request }) {
  return contractJsonEndpoint(request, createRepositoryContract, (data) =>
    httpResult(
      withPrincipal(request, data, (actor, fields) =>
        createRepository(actor, { ...fields, ownerId: actor.subject }),
      ),
    ),
  )
}
export async function createOrganizationRepository({ request, params }: OrganizationRequest) {
  const ownerId = await owner(request, params.org, 'Organization')
  if (ownerId instanceof Response) return ownerId
  return contractJsonEndpoint(request, createOrganizationRepositoryContract, (data) =>
    httpResult(
      withPrincipal(request, data, (actor, fields) =>
        createRepository(actor, { ...fields, ownerId }),
      ),
    ),
  )
}
