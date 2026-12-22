import {
  directoryIdentity,
  featurePatch,
  organizationRepositoryIdentity,
  repositoryFeatures,
  repositoryIdentity,
  repositoryOwner,
  repositorySocialCounts,
} from '../../../../../contracts/repository-projection.schema.ts'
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

import {
  readManagedUsername,
  resolveUsernameForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { privateJson } from '../../../../../../../infrastructure/http/response/http-private-json.server.ts'
import { listPersonalRepositoriesContract } from '../../../../../contracts/repository-list-personal-repositories.contract.ts'
import { listOrganizationRepositoriesContract } from '../../../../../contracts/repository-list-organization-repositories.contract.ts'
import { createOrganizationRepositoryContract } from '../../../../../contracts/repository-create-organization-repository.contract.ts'

function projectPage(
  request: Request,
  result:
    | Awaited<ReturnType<typeof listRepositoriesForActor>>
    | { status: 'unauthenticated' | 'forbidden' },
  data: {
    ownerId: string
    page: number
    per_page: number
    direction?: 'asc' | 'desc'
    type?: string
  },
  login?: string,
) {
  if (result.status !== 'ok')
    return {
      ...result,
      message: result.status === 'forbidden' ? 'Forbidden' : 'Requires authentication',
    }
  return directoryPage(result.repositories, data).map((row) => {
    return {
      ...row,
      ...directoryIdentity(
        row,
        login ? repositoryOwner(request, data.ownerId, login) : undefined,
        data.type,
      ),
      node_id: 'Repository:' + row.id,
    }
  })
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
    (result, data) => projectPage(request, result, data, params.username),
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
    (result, data) => {
      const rows = projectPage(request, result, data)
      return Array.isArray(rows)
        ? rows.map((row) => ({
            ...row,
            ...organizationRepositoryIdentity(request, ownerId, params.org, row),
          }))
        : rows
    },
  )
}
export async function listPersonalRepositories({ request }: { request: Request }) {
  const actor = await withPrincipal(request, {}, (principal) => principal)
  if (!('subject' in actor))
    return privateJson(
      { status: actor.status, message: 'Authentication failed' },
      actor.status === 'forbidden' ? 403 : 401,
    )
  const account = await readManagedUsername(actor, {
    subject: actor.subject,
    target: { kind: 'User', id: actor.subject },
  })
  const login = account.status === 'current' ? account.username : undefined
  return contractJsonEndpoint(
    request,
    listPersonalRepositoriesContract,
    (data) => withPrincipal(request, data, listRepositoriesForActor),
    {},
    () => directoryQuery(request, actor.subject, true),
    (result, data) => projectPage(request, result, data, login),
  )
}
function initialState(
  repository: { id: string; createdAt?: number; defaultBranch?: string },
  features: ReturnType<typeof featurePatch>,
) {
  if (repository.createdAt === undefined || !repository.defaultBranch)
    throw Error('Incomplete creation receipt')
  const at = new Date(repository.createdAt).toISOString()
  return {
    ...repositoryFeatures(features),
    mirror_url: null,
    size: 0,
    ...repositorySocialCounts(0, 0, 0),
    governanceVersion: 0 as const,
    open_issues: 0,
    open_issues_count: 0,
    visibility: 'private' as const,
    private: true,
    archived: false,
    fork: false,
    pushed_at: null,
    created_at: at,
    updated_at: at,
    default_branch: repository.defaultBranch,
  }
}
export function createPersonalRepository({ request }: { request: Request }) {
  return contractJsonEndpoint(request, createRepositoryContract, (data) =>
    httpResult(
      withPrincipal(request, data, async (actor, fields) => {
        const account = await readManagedUsername(actor, {
          subject: actor.subject,
          target: { kind: 'User', id: actor.subject },
        })
        const created = await createRepository(
          actor,
          { ...fields, features: featurePatch(fields), ownerId: actor.subject },
          account.status === 'current' ? account.username : undefined,
        )
        if (created.status !== 'ok') return created
        const { id, name, creationLogin } = created.repository
        return {
          ...created,
          homepage: fields.homepage ?? null,
          description: fields.description || null,
          ...initialState(created.repository, featurePatch(fields)),
          ...(creationLogin
            ? repositoryIdentity(id, repositoryOwner(request, actor.subject, creationLogin), name)
            : { id, name, node_id: 'Repository:' + id }),
        }
      }),
    ),
  )
}
export async function createOrganizationRepository({ request, params }: OrganizationRequest) {
  const ownerId = await owner(request, params.org, 'Organization')
  if (ownerId instanceof Response) return ownerId
  return contractJsonEndpoint(request, createOrganizationRepositoryContract, (data) =>
    httpResult(
      withPrincipal(request, data, async (actor, fields) => {
        const created = await createRepository(
          actor,
          { ...fields, features: featurePatch(fields), ownerId },
          params.org,
        )
        if (created.status !== 'ok') return created
        return {
          ...created,
          homepage: fields.homepage ?? null,
          description: fields.description || null,
          ...initialState(created.repository, featurePatch(fields)),
          ...organizationRepositoryIdentity(
            request,
            ownerId,
            created.repository.creationLogin ?? params.org,
            created.repository,
          ),
        }
      }),
    ),
  )
}
