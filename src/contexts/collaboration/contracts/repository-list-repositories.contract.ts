import { pagination } from './repository-version-resource.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import {
  repositoryIdentityFields,
  repositoryProjectionFields,
  repositoryStateFields,
} from './repository-projection-fields.schema.ts'

export function directoryPage<
  T extends {
    name: string
    createdAt?: number
    pushedAt?: number
    versionStartedAt?: number
    fork?: boolean
    member?: boolean
    modifiedAt?: number
    visibility?: { visible: boolean; kind?: string }
  },
>(
  rows: ReadonlyArray<T>,
  input: {
    since?: number
    before?: number
    type?: string
    visibility?: string
    sort?: string
    direction?: 'asc' | 'desc'
    page: number
    per_page: number
  },
) {
  const scope = input.visibility ?? input.type
  const items = rows.filter((row) => {
    if (
      input.since !== undefined &&
      (row.modifiedAt === undefined || row.modifiedAt <= input.since)
    )
      return false
    if (
      input.before !== undefined &&
      (row.modifiedAt === undefined || row.modifiedAt >= input.before)
    )
      return false
    if (scope === 'member') return row.member === true
    if (scope === 'forks' || scope === 'sources') return row.fork === (scope === 'forks')
    if (scope !== 'public' && scope !== 'private') return true
    return (
      row.visibility?.kind !== 'internal' &&
      Boolean(row.visibility?.visible) === (scope === 'public')
    )
  })
  const sort = input.sort ?? 'full_name'
  const direction = input.direction ?? (sort === 'full_name' ? 'asc' : 'desc')
  const sign = direction === 'asc' ? 1 : -1
  const timestamp = (row: T) =>
    sort === 'created'
      ? row.createdAt
      : sort === 'pushed'
        ? (row.pushedAt ?? row.versionStartedAt)
        : row.modifiedAt
  items.sort((a, b) => {
    const name = a.name.toLowerCase().localeCompare(b.name.toLowerCase())
    if (sort === 'full_name') return sign * name
    const left = timestamp(a),
      right = timestamp(b)
    if (left === undefined || right === undefined)
      return left === right ? name : left === undefined ? 1 : -1
    return sign * (left - right) || name
  })
  const start = (input.page - 1) * input.per_page
  return items.slice(start, start + input.per_page)
}

export function hasDirectoryForkDisclosure(row: { summaryOnly?: boolean; fork?: boolean }) {
  return !row.summaryOnly && row.fork !== undefined
}

export const listRepositoriesContract = {
  operationId: 'repository.repository.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/users/$username/repos', status: 200 },
  input: v.object({
    ownerId: resourceFieldSchema,
    ...pagination,
    type: v.optional(v.picklist(['all', 'owner', 'member'])),
    sort: v.optional(v.picklist(['full_name', 'created', 'updated', 'pushed']), 'full_name'),
    direction: v.optional(v.picklist(['asc', 'desc'])),
  }),
  rpcOutput: v.union([
    v.object({
      status: v.literal('ok'),
      canCreate: v.boolean(),
      repositories: v.array(
        v.object({
          ...repositoryProjectionFields,
          outsideOwnerId: v.optional(resourceFieldSchema),
        }),
      ),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
  output: v.union([
    v.array(
      v.pipe(
        v.object({
          ...repositoryProjectionFields,
          ...repositoryIdentityFields,
          ...repositoryStateFields,
          fork: v.boolean(),
        }),
        v.check((row) => hasDirectoryForkDisclosure(row)),
      ),
    ),
    v.object({
      status: v.picklist(['forbidden', 'not-found', 'unauthenticated']),
      message: v.string(),
    }),
  ]),
} as const
