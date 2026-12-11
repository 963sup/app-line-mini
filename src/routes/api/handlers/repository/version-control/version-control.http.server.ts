import * as v from 'valibot'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import { readVersionResourceForActor } from '../../../../../bootstrap/operations/repository/version-control/read-version-control.server.ts'
import { manageVersionControlForActor } from '../../../../../bootstrap/operations/repository/version-control/manage-version-control.server.ts'
import { contract as writeContract } from '../../../../../contexts/repository/contracts/operations/version-control/manage-version-control.contract.ts'
type Resource = { ownerId: string; repositoryId: string }
export function writeVersion({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    writeContract,
    (input) => withPrincipal(request, input, manageVersionControlForActor),
    { limit: 422 },
    (body) => {
      if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('invalid body')
      const fields = body as Record<string, unknown>
      if (
        (fields.ownerId !== undefined && fields.ownerId !== params.ownerId) ||
        (fields.repositoryId !== undefined && fields.repositoryId !== params.repositoryId)
      )
        throw Error('resource mismatch')
      return { ...fields, ownerId: params.ownerId, repositoryId: params.repositoryId }
    },
  )
}

import { contract as list_branchesContract } from '../../../../../contexts/repository/contracts/operations/version-control/list-branches.contract.ts'
export function list_branches({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    list_branchesContract,
    async (input) =>
      v.parse(
        list_branchesContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'branches' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as read_branchContract } from '../../../../../contexts/repository/contracts/operations/version-control/read-branch.contract.ts'
export function read_branch({
  request,
  params,
}: {
  request: Request
  params: Resource & { branch: string }
}) {
  return contractJsonEndpoint(
    request,
    read_branchContract,
    async (input) =>
      v.parse(
        read_branchContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'branch' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as list_tagsContract } from '../../../../../contexts/repository/contracts/operations/version-control/list-tags.contract.ts'
export function list_tags({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    list_tagsContract,
    async (input) =>
      v.parse(
        list_tagsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'tags' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as list_commitsContract } from '../../../../../contexts/repository/contracts/operations/version-control/list-commits.contract.ts'
export function list_commits({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    list_commitsContract,
    async (input) =>
      v.parse(
        list_commitsContract.output,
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

import { contract as read_commitContract } from '../../../../../contexts/repository/contracts/operations/version-control/read-commit.contract.ts'
export function read_commit({
  request,
  params,
}: {
  request: Request
  params: Resource & { ref: string }
}) {
  return contractJsonEndpoint(
    request,
    read_commitContract,
    async (input) =>
      v.parse(
        read_commitContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'commit' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as compare_commitsContract } from '../../../../../contexts/repository/contracts/operations/version-control/compare-commits.contract.ts'
export function compare_commits({
  request,
  params,
}: {
  request: Request
  params: Resource & { basehead: string }
}) {
  return contractJsonEndpoint(
    request,
    compare_commitsContract,
    async (input) =>
      v.parse(
        compare_commitsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'compare' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as list_forksContract } from '../../../../../contexts/repository/contracts/operations/version-control/list-forks.contract.ts'
export function list_forks({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    list_forksContract,
    async (input) =>
      v.parse(
        list_forksContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'forks' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as list_pullsContract } from '../../../../../contexts/repository/contracts/operations/version-control/list-pulls.contract.ts'
export function list_pulls({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    list_pullsContract,
    async (input) =>
      v.parse(
        list_pullsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'pulls' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as read_pullContract } from '../../../../../contexts/repository/contracts/operations/version-control/read-pull.contract.ts'
export function read_pull({
  request,
  params,
}: {
  request: Request
  params: Resource & { pullNumber: string }
}) {
  return contractJsonEndpoint(
    request,
    read_pullContract,
    async (input) =>
      v.parse(
        read_pullContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'pull' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as read_contentContract } from '../../../../../contexts/repository/contracts/operations/version-control/read-content.contract.ts'
export function read_content({
  request,
  params,
}: {
  request: Request
  params: Resource & { resourceId: string }
}) {
  return contractJsonEndpoint(
    request,
    read_contentContract,
    async (input) =>
      v.parse(
        read_contentContract.output,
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

import { contract as read_topicsContract } from '../../../../../contexts/repository/contracts/operations/version-control/read-topics.contract.ts'
export function read_topics({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    read_topicsContract,
    async (input) =>
      v.parse(
        read_topicsContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'topics' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}

import { contract as read_propertiesContract } from '../../../../../contexts/repository/contracts/operations/version-control/read-properties.contract.ts'
export function read_properties({ request, params }: { request: Request; params: Resource }) {
  return contractJsonEndpoint(
    request,
    read_propertiesContract,
    async (input) =>
      v.parse(
        read_propertiesContract.output,
        await withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'properties' }),
        ),
      ),
    {},
    (query) => ({ ...params }),
  )
}
