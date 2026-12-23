import {
  listAddressesForActor,
  readManagedUsername,
  readPublicProfileForActor,
  resolveUsernameForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import {
  repositoryIdentity,
  repositoryOwner,
} from '../../../../../contracts/repository-projection.schema.ts'
import { repositoryPaths } from '../../../../../contracts/repository-path.schema.ts'
import { pullDetail, pullPage } from './pull-projection.http.server.ts'
import { revisionPage } from './revision-projection.http.server.ts'
import { collectionQuery, pageOf } from '../repository/collection-query.http.server.ts'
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
  listIssuesForActor,
  manageVersionControlForActor,
  readAddressForActor,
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
    async (input) => {
      const response = await withPrincipal(request, input, async (actor, fields) => {
        const value = await readVersionResourceForActor(actor, fields, {
          ...fields,
          kind: 'branch',
        })
        if (value.status !== 'ok') return value
        if (!value.head || !value.branch) throw Error('Missing branch head')
        const page = await revisionPage(actor, params, request, route, [value.head])
        if (page.status !== 'ok') return page
        const paths = repositoryPaths(route.owner, route.repo)
        const name = value.branch.name,
          encoded = encodeURIComponent(name)
        const self = paths.url + '/branches/' + encoded
        const enabled = value.branch.protected === true
        return {
          status: 'ok' as const,
          branch: value.branch,
          name,
          protected: enabled,
          commit: page.items[0],
          protection_url: self + '/protection',
          protection: { enabled, url: self + '/protection' },
          _links: { self, html: paths.html_url + '/tree/' + encoded },
        }
      })
      return v.parse(readBranchContract.output, { message: 'Request failed', ...response })
    },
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
      const url = repositoryPaths(route.owner, route.repo).url
      return v.parse(
        listTagsContract.output,
        pageOf(value.tags, input).map((t) => {
          const id = encodeURIComponent(t.commitId)
          return {
            ...t,
            node_id: 'Tag:' + params.repositoryId + ':' + t.name,
            commit: { sha: t.commitId, url: url + '/commits/' + id },
            zipball_url: url + '/zipball/' + id,
            tarball_url: url + '/tarball/' + id,
          }
        }),
      )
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
          const response = await readVersionResourceForActor(actor, params, {
            ...params,
            kind: 'commits',
            ref: input.sha,
            path: input.path,
            since: input.since,
            until: input.until,
            authorId,
            committerId,
          })
          if (response.status !== 'ok') return response
          if (!response.commits) throw Error('Missing commits')
          return revisionPage(actor, params, request, route, pageOf(response.commits, input))
        }),
      )
      if (value.status !== 'ok') return value
      return v.parse(listCommitsContract.output, value.items)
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
    async (input) => {
      const response = await withPrincipal(request, input, async (actor, fields) => {
        const value = await readVersionResourceForActor(actor, fields, {
          ...fields,
          kind: 'commit',
        })
        if (value.status !== 'ok') return value
        if (!value.commit) throw Error('Missing revision')
        const page = await revisionPage(actor, params, request, route, [value.commit])
        if (page.status !== 'ok') return page
        const row = page.items[0]
        return {
          ...row,
          status: 'ok' as const,
          files: value.files,
          commit: { ...value.commit, ...row.commit },
        }
      })
      return v.parse(readCommitContract.output, { message: 'Request failed', ...response })
    },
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
    async (input) => {
      const response = await withPrincipal(request, input, async (actor, fields) => {
        const value = await readVersionResourceForActor(actor, fields, {
          ...fields,
          kind: 'compare',
          paged: ['page', 'per_page'].some((key) => new URL(request.url).searchParams.has(key)),
        })
        if (value.status !== 'ok') return value
        if (!('base' in value) || !('common' in value)) throw Error('Missing comparison')
        const page = await revisionPage(actor, params, request, route, [
          value.base,
          value.common,
          ...value.commits,
        ])
        if (page.status !== 'ok') return page
        const [base_commit, merge_base_commit, ...commits] = page.items
        const paths = repositoryPaths(route.owner, route.repo)
        const suffix =
          '/compare/' +
          encodeURIComponent(value.base.id) +
          '...' +
          encodeURIComponent(value.head.id)
        const url = paths.url + suffix
        const ahead = value.total_commits
        return {
          status: ahead
            ? value.behind
              ? 'diverged'
              : 'ahead'
            : value.behind
              ? 'behind'
              : 'identical',
          base_commit,
          merge_base_commit,
          commits,
          files: value.files,
          total_commits: ahead,
          ahead_by: ahead,
          behind_by: value.behind,
          url,
          html_url: paths.html_url + suffix,
          permalink_url: paths.html_url + suffix,
          diff_url: url + '#files',
          patch_url: url + '#commits',
        }
      })
      return v.parse(compareCommitsContract.output, { message: 'Request failed', ...response })
    },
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
      const projected = await withPrincipal(request, input, async (actor) => {
        const value = await httpResult(
          readVersionResourceForActor(actor, params, {
            kind: 'forks',
            ranked: input.sort === 'watchers' || input.sort === 'stargazers',
          }),
        )
        if (value.status !== 'ok') return value
        if (!value.forks) throw Error('Unexpected version resource')
        const sorted = orderedForks(value.forks, input.sort)
        const rows = []
        // Resolve addresses before paging, so unavailable owners do not leave holes.
        for (
          let offset = 0;
          offset < sorted.length && rows.length < input.page * input.per_page;
          offset += 16
        ) {
          const batch = sorted.slice(offset, offset + 16)
          const resolved = await listAddressesForActor(actor, {
            subject: actor.subject,
            targets: batch.map((f) => ({
              kind: 'Repository' as const,
              id: f.repositoryId,
              ownerId: f.ownerId,
            })),
          })
          if (resolved.status !== 'ok')
            return { status: 'forbidden' as const, message: 'Forbidden' }
          for (const [index, fork] of batch.entries()) {
            const address = resolved.addresses[index]
            if (!address || address.slug !== fork.name) continue
            rows.push({
              ...fork,
              ...repositoryIdentity(
                fork.repositoryId,
                repositoryOwner(request, fork.ownerId, address.username),
                fork.name,
              ),
              updated_at: new Date(fork.updatedAt).toISOString(),
              fork: true as const,
              created_at: new Date(fork.createdAt).toISOString(),
            })
          }
        }
        return v.parse(listForksContract.output, pageOf(rows, input))
      })
      return Array.isArray(projected)
        ? projected
        : {
            ...projected,
            message: 'message' in projected ? projected.message : 'Authentication failed',
          }
    },
    {},
    () => collectionQuery(request, params),
  )
}

type Attribution = { name: string; email: string }
// Supplied attribution is a precondition, never a replacement for the authenticated author.
export async function pushContent(
  actor: Parameters<typeof manageVersionControlForActor>[0],
  command: Extract<Parameters<typeof manageVersionControlForActor>[1], { action: 'push' }> & {
    author?: Attribution
    committer?: Attribution
  },
) {
  const { author, committer, ...fields } = command
  if (author || committer) {
    const profile = await readPublicProfileForActor(actor, {
      subject: actor.subject,
      profileId: actor.subject,
    })
    if (
      profile.status !== 'ok' ||
      [author, committer].some(
        (a) =>
          a && (a.name !== profile.profile.displayName || a.email !== profile.profile.publicEmail),
      )
    )
      return { status: 'forbidden' } as const
  }
  return manageVersionControlForActor(actor, fields)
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
      const result = await httpResult(
        withPrincipal(request, input, async (actor) => {
          const value = await readVersionResourceForActor(actor, params, { kind: 'pulls' })
          if (value.status !== 'ok') return value
          if (!value.pulls) throw Error('Unexpected version resource')
          return pullPage(
            actor,
            params,
            request,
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
        }),
      )
      return v.parse(listPullsContract.output, result.status === 'ok' ? result.items : result)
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
            pullDetail(actor, fields, request, Number(fields.pullNumber)),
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
    async (input) => {
      const value = await httpResult(
        withPrincipal(request, input, (actor, fields) =>
          readVersionResourceForActor(actor, fields, { ...fields, kind: 'content' }),
        ),
      )
      if (value.status !== 'ok') return value
      if (!value.entry || !value.commitId) throw Error('Unexpected content resource')
      const { entry, commitId } = value
      // External resources are immutable references, never a grant to fetch their bytes.
      const data =
        entry.kind === 'data'
          ? entry.content
          : JSON.stringify({
              kind: entry.kind,
              resourceId: entry.resourceId,
              sourceRepositoryId: entry.sourceRepositoryId,
              revisionId: entry.revisionId,
            })
      const bytes = Buffer.from(data, 'utf8')
      const url =
        repositoryPaths(route.owner, route.repo).url +
        '/contents/' +
        encodeURIComponent(entry.resourceId) +
        '?ref=' +
        encodeURIComponent(commitId)
      return v.parse(readContentContract.output, {
        status: 'ok',
        entry,
        type: 'file',
        name: entry.resourceId,
        path: entry.resourceId,
        sha: commitId,
        size: bytes.length,
        url,
        html_url: null,
        git_url: null,
        download_url: null,
        encoding: 'base64',
        content: bytes.toString('base64'),
        _links: { self: url, html: null, git: null },
      })
    },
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
      const { default_branch_only, organization, ...fields } = input
      const result = await httpResult(
        withPrincipal(request, input, async (actor) => {
          let ownerId = actor.subject
          let login: string
          if (organization !== undefined) {
            const account = await resolveUsernameForActor(actor, {
              subject: actor.subject,
              username: organization,
            })
            if (account.status !== 'current' || account.target.kind !== 'Organization')
              return { status: 'not-found' as const }
            ownerId = account.target.id
            login = organization
          } else {
            const account = await readManagedUsername(actor, {
              subject: actor.subject,
              target: { kind: 'User', id: actor.subject },
            })
            if (account.status !== 'current') return { status: 'conflict' as const }
            login = account.username
          }
          const created = await manageVersionControlForActor(actor, {
            ...fields,
            ...(default_branch_only && { defaultBranchOnly: default_branch_only }),
            ...(organization !== undefined && { destinationOrganizationId: ownerId }),
            action: 'fork',
          })
          if (created.status !== 'ok') return created
          const detail = await readAddressForActor(actor, {
            owner: login,
            repo: fields.name.trim(),
          })
          if (
            detail.status !== 'ok' ||
            detail.id !== created.repositoryId ||
            detail.owner.id !== ownerId ||
            !detail.fork
          )
            return { status: 'conflict' as const }
          return {
            ...detail,
            ...repositoryIdentity(
              detail.id,
              repositoryOwner(request, ownerId, detail.owner.login),
              detail.name,
            ),
            repositoryId: detail.id,
          }
        }),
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
      const result = await httpResult(
        withPrincipal(request, command, async (actor, cmd) => {
          const { issue, title, ...proposal } = cmd
          let subject = title
          if (issue !== undefined) {
            const selection = await listIssuesForActor(actor, { ...params, detailNumber: issue })
            if (selection.status !== 'ok') return selection
            const row = selection.issues.find((item) => item.number === issue)
            if (!row) return { status: 'not-found' } as const
            subject = '#' + issue + ' ' + row.title
          }
          if (!subject || subject.length > 200) return { status: 'invalid' } as const
          const saved = await manageVersionControlForActor(actor, { ...proposal, title: subject })
          if (saved.status !== 'ok') return saved
          if (!saved.number) return { status: 'not-found' } as const
          return pullDetail(actor, params, request, saved.number)
        }),
      )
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
          async (actor, cmd) => {
            const { base, state, expectedBaseCommitId, expectedHeadCommitId, ...edit } = cmd
            if (base !== undefined) {
              const current = await readVersionResourceForActor(actor, params, {
                kind: 'pull',
                pullNumber: String(pull_number),
              })
              if (current.status !== 'ok') return current
              if (current.pull?.request.base.name !== base) return { status: 'conflict' } as const
            }
            const saved =
              state === 'closed'
                ? await manageVersionControlForActor(actor, { ...edit, action: 'close-pull' })
                : state === 'open' && expectedBaseCommitId && expectedHeadCommitId
                  ? await manageVersionControlForActor(actor, {
                      ...edit,
                      action: 'reopen-pull',
                      expectedBaseCommitId,
                      expectedHeadCommitId,
                    })
                  : await manageVersionControlForActor(actor, edit)
            return saved.status === 'ok' ? pullDetail(actor, params, request, pull_number) : saved
          },
        ),
      )
      return v.parse(updatePullContract.output, result)
    },
    { limit: 422 },
    withRouteIdentity(params),
  )
}
