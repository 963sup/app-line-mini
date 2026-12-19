import { isInputRecord } from '../../../../../core/operation/record.ts'
import * as v from 'valibot'
import { withPrincipal } from '../../../../../bootstrap/index.server.ts'
import { contractJsonEndpoint } from '../../../../../infrastructure/http/response/json-endpoint.server.ts'
import {
  manageVersionControlForActor,
  readVersionResourceForActor,
} from '../../../../../bootstrap/operations/repository/index.server.ts'
import { manageVersionControlContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/manage-version-control.contract.ts'
import { listBranchesContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/list-branches.contract.ts'
import { readBranchContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/read-branch.contract.ts'
import { listTagsContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/list-tags.contract.ts'
import { listCommitsContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/list-commits.contract.ts'
import { readCommitContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/read-commit.contract.ts'
import { compareCommitsContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/compare-commits.contract.ts'
import { listForksContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/list-forks.contract.ts'
import { listPullsContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/list-pulls.contract.ts'
import { readPullContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/read-pull.contract.ts'
import { readContentContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/read-content.contract.ts'
import { readTopicsContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/read-topics.contract.ts'
import { readPropertiesContract } from '../../../../../contexts/collaboration/repository/contracts/operations/version-control/read-properties.contract.ts'

type Resource = { ownerId: string; repositoryId: string }
export function writeVersion({ request, params }: { request: Request; params: Resource }) {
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

export function listBranches({ request, params }: { request: Request; params: Resource }) {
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

export function readBranch({
  request,
  params,
}: {
  request: Request
  params: Resource & { branch: string }
}) {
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

export function listTags({ request, params }: { request: Request; params: Resource }) {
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

export function listCommits({ request, params }: { request: Request; params: Resource }) {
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

export function readCommit({
  request,
  params,
}: {
  request: Request
  params: Resource & { ref: string }
}) {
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

export function compareCommits({
  request,
  params,
}: {
  request: Request
  params: Resource & { basehead: string }
}) {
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

export function listForks({ request, params }: { request: Request; params: Resource }) {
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

export function listPulls({ request, params }: { request: Request; params: Resource }) {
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

export function readPull({
  request,
  params,
}: {
  request: Request
  params: Resource & { pullNumber: string }
}) {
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

export function readContent({
  request,
  params,
}: {
  request: Request
  params: Resource & { resourceId: string }
}) {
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

export function readTopics({ request, params }: { request: Request; params: Resource }) {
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

export function readProperties({ request, params }: { request: Request; params: Resource }) {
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
