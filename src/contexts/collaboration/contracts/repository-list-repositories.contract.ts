import { pagination } from './repository-version-resource.schema.ts'
import * as v from 'valibot'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'

import { repositoryProjectionFields } from './repository-projection.schema.ts'

export function directoryPage<
  T extends { name: string; modifiedAt?: number; visibility?: { visible: boolean; kind?: string } },
>(
  rows: ReadonlyArray<T>,
  input: {
    since?: number
    before?: number
    type?: string
    visibility?: string
    direction: 'asc' | 'desc'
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
    if (scope !== 'public' && scope !== 'private') return true
    return (
      row.visibility?.kind !== 'internal' &&
      Boolean(row.visibility?.visible) === (scope === 'public')
    )
  })
  if (input.direction === 'desc') items.reverse()
  const start = (input.page - 1) * input.per_page
  return items.slice(start, start + input.per_page)
}

export const listRepositoriesContract = {
  operationId: 'repository.repository.list',
  authentication: 'required',
  http: { method: 'GET', path: '/api/users/$username/repos', status: 200 },
  input: v.object({
    ownerId: resourceFieldSchema,
    ...pagination,
    type: v.optional(v.picklist(['all', 'owner'])),
    sort: v.optional(v.literal('full_name'), 'full_name'),
    direction: v.optional(v.picklist(['asc', 'desc']), 'asc'),
  }),
  rpcOutput: v.union([
    v.object({
      status: v.literal('ok'),
      canCreate: v.boolean(),
      repositories: v.array(v.object(repositoryProjectionFields)),
    }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
  output: v.union([
    v.array(v.object(repositoryProjectionFields)),
    v.object({
      status: v.picklist(['forbidden', 'not-found', 'unauthenticated']),
      message: v.string(),
    }),
  ]),
} as const
