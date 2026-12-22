import { resolveRepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import type { RepositoryRoute } from '../repository/resolve-repository.http.server.ts'
import { isInputRecord } from '../../../../../../../core/operation/operation-record.core.ts'
import * as v from 'valibot'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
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
import { listForksContract } from '../../../../../contracts/repository-version-control-list-forks.contract.ts'
import { listPullsContract } from '../../../../../contracts/repository-version-control-list-pulls.contract.ts'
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
    async (input) =>
      v.parse(
        listBranchesContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'branches' }),
        ),
      ),
    {},
    () => ({ ...params }),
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
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'branch' }),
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
    async (input) =>
      v.parse(
        listTagsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'tags' }),
        ),
      ),
    {},
    () => ({ ...params }),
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
    async (input) =>
      v.parse(
        listCommitsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'commits' }),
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
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'commit' }),
        ),
      ),
    {},
    () => ({ ...params }),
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
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'compare' }),
        ),
      ),
    {},
    () => ({ ...params }),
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
    async (input) =>
      v.parse(
        listForksContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'forks' }),
        ),
      ),
    {},
    () => ({ ...params }),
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
    async (input) =>
      v.parse(
        listPullsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'pulls' }),
        ),
      ),
    {},
    () => ({ ...params }),
  )
}

export async function readPull({
  request,
  params: route,
}: {
  request: Request
  params: RepositoryRoute & { pullNumber: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readPullContract,
    async (input) =>
      v.parse(
        readPullContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'pull' }),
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
  params: RepositoryRoute & { resourceId: string }
}) {
  const params = await resolveRepositoryRoute(request, route)
  if (params instanceof Response) return params
  return contractJsonEndpoint(
    request,
    readContentContract,
    async (input) =>
      v.parse(
        readContentContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'content' }),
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
    async (input) =>
      v.parse(
        readTopicsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'topics' }),
        ),
      ),
    {},
    () => ({ ...params }),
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
    async (input) =>
      v.parse(
        readPropertiesContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'properties' }),
        ),
      ),
    {},
    () => ({ ...params }),
  )
}
