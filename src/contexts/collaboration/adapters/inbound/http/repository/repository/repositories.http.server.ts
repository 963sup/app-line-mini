import {
  featurePatch,
  organizationRepositoryIdentity,
  repositoryFeatures,
  repositoryIdentity,
  repositoryOwner,
  repositorySocialCounts,
  repositoryState,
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
  readAddressForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'

import {
  readManagedUsername,
  resolveUsernameForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { privateJson } from '../../../../../../../infrastructure/http/response/http-private-json.server.ts'
import { listPersonalRepositoriesContract } from '../../../../../contracts/repository-list-personal-repositories.contract.ts'
import { listOrganizationRepositoriesContract } from '../../../../../contracts/repository-list-organization-repositories.contract.ts'
import { createOrganizationRepositoryContract } from '../../../../../contracts/repository-create-organization-repository.contract.ts'

type DirectoryInput = {
  ownerId: string
  page: number
  per_page: number
  direction?: 'asc' | 'desc'
  type?: string
}

function directoryError(status: 'forbidden' | 'unauthenticated') {
  return { status, message: status === 'forbidden' ? 'Forbidden' : 'Requires authentication' }
}

function userDirectory(
  request: Request,
  result:
    | Awaited<ReturnType<typeof listRepositoriesForActor>>
    | { status: 'unauthenticated' | 'forbidden' },
  input: DirectoryInput,
  login?: string,
) {
  if (result.status !== 'ok') return directoryError(result.status)
  const items = []
  for (const row of directoryPage(
    result.repositories.filter((candidate) => !candidate.summaryOnly),
    input,
  )) {
    if (!('fork' in row) || typeof row.fork !== 'boolean') throw Error('Missing repository lineage')
    const username = input.type === 'member' ? result.memberLogins.get(row.id) : login
    const ownerId = input.type === 'member' ? row.directoryOwnerId : input.ownerId
    if (!username || !ownerId) return directoryError('forbidden')
    const identity = repositoryOwner(request, ownerId, username)
    items.push({
      ...row,
      ...repositoryState({ ...row, fork: row.fork }),
      fork: row.fork,
      ...repositoryIdentity(row.id, identity, row.name),
    })
  }
  return items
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
    (result, data) => userDirectory(request, result, data, params.username),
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
      return result.status === 'ok'
        ? directoryPage(
            result.repositories.filter((candidate) => !candidate.summaryOnly),
            data,
          ).map((row) => {
            if (!('fork' in row) || typeof row.fork !== 'boolean')
              throw Error('Missing repository lineage')
            return {
              ...row,
              ...repositoryState({ ...row, fork: row.fork }),
              ...organizationRepositoryIdentity(request, ownerId, params.org, row),
              fork: row.fork,
            }
          })
        : directoryError(result.status)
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
    async (data) => {
      const page = userDirectory(
        request,
        await withPrincipal(request, data, listRepositoriesForActor),
        data,
        login,
      )
      if (!Array.isArray(page)) return page
      // Only hydrate the selected page. Recheck names and access after pagination.
      const rows = []
      for (let offset = 0; offset < page.length; offset += 8) {
        const batch = await Promise.all(
          page.slice(offset, offset + 8).map(async (row) => {
            const current = await readAddressForActor(actor, {
              owner: row.owner.login,
              repo: row.name,
            })
            if (
              current.status !== 'ok' ||
              current.id !== row.id ||
              current.owner.id !== row.owner.id ||
              current.name !== row.name ||
              current.owner.login !== row.owner.login
            )
              return
            return { ...row, ...current, owner: row.owner }
          }),
        )
        for (const row of batch) if (row) rows.push(row)
      }
      return rows
    },
    {},
    () => directoryQuery(request, actor.subject, true),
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
    language: null,
    license: null,
    disabled: false,
    size: 0,
    ...repositorySocialCounts(0, 0, 0, 0),
    governanceVersion: 0 as const,
    open_issues: 0,
    open_issues_count: 0,
    visibility: 'private' as const,
    private: true,
    archived: false,
    fork: false,
    pushed_at: at,
    last_snapshot_at: null,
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
        if (account.status !== 'current') return { status: 'conflict' as const }
        const created = await createRepository(
          actor,
          {
            ...fields,
            isTemplate: fields.is_template,
            features: featurePatch(fields),
            ownerId: actor.subject,
          },
          account.username,
        )
        if (created.status !== 'ok') return created
        const { id, name, creationLogin } = created.repository
        return {
          ...created,
          homepage: fields.homepage ?? null,
          description: fields.description || null,
          ...initialState(created.repository, featurePatch(fields)),
          is_template: fields.is_template ?? false,
          ...repositoryIdentity(
            id,
            repositoryOwner(request, actor.subject, creationLogin ?? account.username),
            name,
          ),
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
          { ...fields, isTemplate: fields.is_template, features: featurePatch(fields), ownerId },
          params.org,
        )
        if (created.status !== 'ok') return created
        return {
          ...created,
          homepage: fields.homepage ?? null,
          description: fields.description || null,
          ...initialState(created.repository, featurePatch(fields)),
          is_template: fields.is_template ?? false,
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
