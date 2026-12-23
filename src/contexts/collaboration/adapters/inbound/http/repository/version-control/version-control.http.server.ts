import { collectionQuery, pageOf } from '../repository/collection-query.http.server.ts'
import { resolveUsernameForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { createForkContract } from '../../../../../contracts/repository-version-control-create-fork.contract.ts'
import { createPullContract } from '../../../../../contracts/repository-version-control-create-pull.contract.ts'
import { updatePullContract } from '../../../../../contracts/repository-version-control-update-pull.contract.ts'
import { setPropertiesContract } from '../../../../../contracts/repository-version-control-set-properties.contract.ts'
import { setTopicsContract } from '../../../../../contracts/repository-version-control-set-topics.contract.ts'
import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import * as v from 'valibot'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import {
  manageVersionControlForActor,
  readVersionResourceForActor,
} from '../../../../../../../bootstrap/operations/repository/repository-public.server.ts'
import { manageVersionControlContract } from '../../../../../contracts/repository-version-control-manage-version-control.contract.ts'
import { listBranchesContract } from '../../../../../contracts/repository-version-control-list-branches.contract.ts'
import { readBranchContract } from '../../../../../contracts/repository-version-control-read-branch.contract.ts'
import { listTagsContract } from '../../../../../contracts/repository-version-control-list-tags.contract.ts'
import { listCommitsContract } from '../../../../../contracts/repository-version-control-list-commits.contract.ts'
import { readCommitContract } from '../../../../../contracts/repository-version-control-read-commit.contract.ts'
import { compareCommitsContract } from '../../../../../contracts/repository-version-control-compare-commits.contract.ts'
import {
  listForksContract,
  orderedForks,
} from '../../../../../contracts/repository-version-control-list-forks.contract.ts'
import {
  listPullsContract,
  orderedPulls,
} from '../../../../../contracts/repository-version-control-list-pulls.contract.ts'
import { readPullContract } from '../../../../../contracts/repository-version-control-read-pull.contract.ts'
import { readContentContract } from '../../../../../contracts/repository-version-control-read-content.contract.ts'
import { readTopicsContract } from '../../../../../contracts/repository-version-control-read-topics.contract.ts'
import { readPropertiesContract } from '../../../../../contracts/repository-version-control-read-properties.contract.ts'

export async function writeVersion({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    manageVersionControlContract,
    (input) => withPrincipal(request, input, manageVersionControlForActor),
    { limit: 422 },
    (body) => {
      if (!isInputRecord(body)) throw Error('invalid body')
      if (
        (body.ownerId !== undefined && body.ownerId !== params.ownerId) ||
        (body.repositoryId !== undefined && body.repositoryId !== params.repositoryId)
      )
        throw Error('resource mismatch')
      return { ...body, ownerId: params.ownerId, repositoryId: params.repositoryId }
    },
  )
}

export async function listBranches({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listBranchesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readVersionResourceForActor(actor, params, { ...params, kind: 'branches' }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.branches) throw Error('Unexpected version resource')
      return v.parse(
        listBranchesContract.output,
        pageOf(
          value.branches
            .filter(
              (row) => input.protected === undefined || Boolean(row.protected) === input.protected,
            )
            .flatMap((row) => {
              if (row.headCommitId === null) return []
              return [
                {
                  name: row.name,
                  protected: Boolean(row.protected),
                  commit: {
                    sha: row.headCommitId,
                    url: new URL(
                      '../commits/' + encodeURIComponent(row.headCommitId),
                      request.url.replace(/\?.*$/, '').replace(/\/?$/, '/'),
                    ).href,
                  },
                },
              ]
            }),
          input,
        ),
      )
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function readBranch({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { branch: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readBranchContract,
    async (input) =>
      v.parse(
        readBranchContract.output,
        await httpResult(
          withPrincipal(request, input, (actor, fields) =>
            readVersionResourceForActor(actor, fields, { ...fields, kind: 'branch' }),
          ),
        ),
      ),
    {},
    () => ({ ...params }),
  )
}

export async function listTags({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listTagsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readVersionResourceForActor(actor, params, { ...params, kind: 'tags' }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.tags) throw Error('Unexpected version resource')
      return v.parse(listTagsContract.output, pageOf(value.tags, input))
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function listCommits({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listCommitsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const resolveUser = async (login?: string) => {
            if (login === undefined) return
            const result = await resolveUsernameForActor(actor, {
              subject: actor.subject,
              username: login,
            })
            return result.status === 'current' && result.target.kind === 'User'
              ? result.target.id
              : null
          }
          const authorId = await resolveUser(input.author)
          const committerId =
            input.committer === input.author ? authorId : await resolveUser(input.committer)
          return readVersionResourceForActor(actor, params, {
            ...params,
            kind: 'commits',
            ref: input.sha,
            path: input.path,
            since: input.since,
            until: input.until,
            authorId,
            committerId,
          })
        }),
      )
      if (value.status !== 'ok') return value
      if (!value.commits) throw Error('Unexpected version resource')
      return v.parse(listCommitsContract.output, pageOf(value.commits, input))
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function readCommit({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { ref: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readCommitContract,
    async (input) =>
      v.parse(
        readCommitContract.output,
        await httpResult(
          withPrincipal(request, input, (actor, fields) =>
            readVersionResourceForActor(actor, fields, { ...fields, kind: 'commit' }),
          ),
        ),
      ),
    {},
    () => collectionQuery(request, params),
  )
}

export async function compareCommits({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { basehead: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    compareCommitsContract,
    async (input) =>
      v.parse(
        compareCommitsContract.output,
        await httpResult(
          withPrincipal(request, input, (actor, fields) =>
            readVersionResourceForActor(actor, fields, {
              ...fields,
              kind: 'compare',
              paged: ['page', 'per_page'].some((key) => new URL(request.url).searchParams.has(key)),
            }),
          ),
        ),
      ),
    {},
    () => collectionQuery(request, params),
  )
}

export async function listForks({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listForksContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readVersionResourceForActor(actor, params, {
            ...params,
            kind: 'forks',
            ranked: input.sort === 'watchers' || input.sort === 'stargazers',
          }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.forks) throw Error('Unexpected version resource')
      const page = pageOf(orderedForks(value.forks, input.sort), input)
      return v.parse(
        listForksContract.output,
        page.map((fork) => ({
          ...fork,
          id: fork.repositoryId,
          fork: true,
          created_at: new Date(fork.createdAt).toISOString(),
        })),
      )
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function listPulls({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    listPullsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readVersionResourceForActor(actor, params, { ...params, kind: 'pulls' }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.pulls) throw Error('Unexpected version resource')
      return v.parse(
        listPullsContract.output,
        pageOf(
          orderedPulls(
            value.pulls.filter(
              ({ request: r }) =>
                (input.state === 'all' ||
                  (input.state === 'closed' ? r.state !== 'open' : r.state === 'open')) &&
                (!input.base || input.base === r.base.name) &&
                (!input.head || input.head === r.head.name),
            ),
            input,
            Date.now(),
          ),
          input,
        ),
      )
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function readPull({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { pull_number: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    pullNumber: route.pull_number,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readPullContract,
    async (input) =>
      v.parse(
        readPullContract.output,
        await httpResult(
          withPrincipal(request, input, (actor, fields) =>
            readVersionResourceForActor(actor, fields, { ...fields, kind: 'pull' }),
          ),
        ),
      ),
    {},
    () => ({ ...params }),
  )
}

export async function readContent({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { path: string }
}) {
  const params = await resolveRepositoryRoute(request, {
    owner: route.owner,
    repo: route.repo,
    resourceId: route.path,
  })
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readContentContract,
    async (input) =>
      v.parse(
        readContentContract.output,
        await httpResult(
          withPrincipal(request, input, (actor, fields) =>
            readVersionResourceForActor(actor, fields, { ...fields, kind: 'content' }),
          ),
        ),
      ),
    {},
    (query) => ({
      ...params,
      ...((query as Record<string, string>).ref
        ? { ref: (query as Record<string, string>).ref }
        : {}),
    }),
  )
}

export async function readTopics({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readTopicsContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readVersionResourceForActor(actor, params, { ...params, kind: 'topics' }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.topics) throw Error('Unexpected version resource')
      return v.parse(readTopicsContract.output, {
        status: 'ok',
        names: pageOf(value.topics, input),
        version: value.version,
      })
    },
    {},
    () => collectionQuery(request, params),
  )
}

export async function readProperties({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readPropertiesContract,
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor) =>
          readVersionResourceForActor(actor, params, { ...params, kind: 'properties' }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.properties) throw Error('Unexpected version resource')
      return v.parse(
        readPropertiesContract.output,
        value.properties.map((row) => ({ property_name: row.name, value: row.value })),
      )
    },
    {},
    () => params,
  )
}

export async function setTopics({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    setTopicsContract,
    async (input) => {
      const { names, ...scope } = input
      const command = { ...scope, action: 'set-topics' as const, topics: names }
      const result = await httpResult(withPrincipal(request, command, manageVersionControlForActor))
      return result.status === 'ok' ? { status: 'ok' as const, names } : result
    },
    { limit: 422 },
    (body) => {
      if (!isInputRecord(body) || 'ownerId' in body || 'repositoryId' in body)
        throw Error('Resource is supplied by the route')
      return { ...body, ...params }
    },
  )
}

export async function setProperties({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    setPropertiesContract,
    async (input) => {
      const { properties, ...scope } = input
      const command = {
        ...scope,
        action: 'set-properties' as const,
        properties: properties.map((p) => ({ name: p.property_name, value: p.value })),
      }
      const result = await httpResult(withPrincipal(request, command, manageVersionControlForActor))
      return result
    },
    { limit: 422 },
    (body) => {
      if (!isInputRecord(body) || 'ownerId' in body || 'repositoryId' in body)
        throw Error('Resource is supplied by the route')
      return { ...body, ...params }
    },
  )
}

export function withRouteIdentity(params: {
  ownerId: string
  repositoryId: string
  pull_number?: string
}) {
  return (body: unknown) => {
    if (!isInputRecord(body) || Object.keys(params).some((field) => Object.hasOwn(body, field)))
      throw Error('Resource is supplied by the route')
    return { ...body, ...params }
  }
}

type RepositoryWriteRequest = { request: Request; params: RepositoryRoute }

export async function createFork({ request, params: route }: RepositoryWriteRequest) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    createForkContract,
    async (input) => {
      const { default_branch_only, ...fields } = input
      const result = await httpResult(
        withPrincipal(
          request,
          {
            ...fields,
            ...(default_branch_only && { defaultBranchOnly: default_branch_only }),
            action: 'fork' as const,
          },
          manageVersionControlForActor,
        ),
      )
      return v.parse(createForkContract.output, result)
    },
    { limit: 422 },
    withRouteIdentity(params),
  )
}

export async function createPull({ request, params: route }: RepositoryWriteRequest) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    createPullContract,
    async (input) => {
      const { base, head, head_repo, maintainer_can_modify, ...rest } = input
      const fields = {
        ...rest,
        ...(maintainer_can_modify !== undefined && { maintainerCanModify: maintainer_can_modify }),
      }
      // Resolve the head independently. A moved source must never redirect the write to another base.
      const source =
        head.owner === undefined
          ? params
          : await resolveRepositoryRoute(request, {
              owner: head.owner,
              repo: head_repo ?? route.repo,
            })
      if (source instanceof Response) return { status: 'not-found' as const, message: 'Not Found' }
      const command = {
        ...fields,
        action: 'create-pull' as const,
        baseBranch: base,
        headBranch: head.branch,
        headRepositoryId: source.repositoryId,
        headOwnerId: source.ownerId,
      }
      const result = await httpResult(withPrincipal(request, command, manageVersionControlForActor))
      return v.parse(createPullContract.output, result)
    },
    { limit: 422 },
    withRouteIdentity(params),
  )
}

export async function updatePull({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { pull_number: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    updatePullContract,
    async (input) => {
      const { pull_number, maintainer_can_modify, ...rest } = input
      const fields = {
        ...rest,
        ...(maintainer_can_modify !== undefined && { maintainerCanModify: maintainer_can_modify }),
      }
      const result = await httpResult(
        withPrincipal(
          request,
          { ...fields, action: 'update-pull' as const, number: pull_number },
          manageVersionControlForActor,
        ),
      )
      return v.parse(updatePullContract.output, result)
    },
    { limit: 422 },
    withRouteIdentity(params),
  )
}
