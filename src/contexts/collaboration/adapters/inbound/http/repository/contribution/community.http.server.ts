import { listSubscribersContract } from '../../../../../contracts/repository-contribution-list-subscribers.contract.ts'
import { listStargazersContract } from '../../../../../contracts/repository-contribution-list-stargazers.contract.ts'
import { listContributorsContract } from '../../../../../contracts/repository-contribution-list-contributors.contract.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { repositoryContributors } from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { publicUsernamesForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { collectionQuery } from '../repository/collection-query.http.server.ts'
import { publicUserIdentity } from '../../../../../contracts/repository-projection.schema.ts'
import { communityPage } from '../../../../../contracts/repository-community.schema.ts'

type Query = { request: Request; params: RepositoryRoute }
async function community(
  actor: Parameters<typeof repositoryContributors>[0],
  params: { ownerId: string; repositoryId: string },
  input: { page: number; per_page: number; anon?: boolean },
  collection?: 'stargazers' | 'watchers',
) {
  const source = await repositoryContributors(actor, {
    ...params,
    includeCommunity: !!collection,
    collection,
  })
  if (source.status !== 'ok') return source
  if (collection && !source.community) throw Error('Missing community snapshot')
  const rows = collection
    ? source.community![collection].map((uid) => ({ uid }))
    : source.contributors
  const names = await publicUsernamesForActor(
    actor,
    rows.map((row) => row.uid),
  )
  return { status: 'ok' as const, rows: communityPage(rows, names, input) }
}

export async function listContributors({ request, params: route }: Query) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listContributorsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) => community(actor, params, input)),
      )
      if (value.status !== 'ok') return value
      return value.rows.map((row) => {
        if (row.count === undefined) throw Error('Missing contribution count')
        return {
          ...('id' in row
            ? publicUserIdentity(request, row.login, row.id)
            : { type: 'Anonymous' as const }),
          contributions: row.count,
        }
      })
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function listStargazers({ request, params: route }: Query) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listStargazersContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) => community(actor, params, input, 'stargazers')),
      )
      if (value.status !== 'ok') return value
      return value.rows.map((row) => {
        if (!('id' in row)) throw Error('Unnamed community member')
        return publicUserIdentity(request, row.login, row.id)
      })
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function listSubscribers({ request, params: route }: Query) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listSubscribersContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) => community(actor, params, input, 'watchers')),
      )
      if (value.status !== 'ok') return value
      return value.rows.map((row) => {
        if (!('id' in row)) throw Error('Unnamed community member')
        return publicUserIdentity(request, row.login, row.id)
      })
    },
    {},
    () => collectionQuery(request, params),
  )
}
