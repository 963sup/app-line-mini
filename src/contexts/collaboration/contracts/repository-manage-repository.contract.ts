import { resourceFieldSchema, resourceInputSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { resourceFields } from '../../../core/resource/resource-input.core.ts'
import {
  isOrganizationId,
  organizationScope,
} from '../../governance/contracts/organization-public.api.ts'
import { addressSettings } from '../domain/repository-location-address.vo.ts'

/** Structural target fields shared by strict deletion and management inputs. */
export const managementTarget = {
  id: resourceFieldSchema,
  organizationId: v.optional(v.custom<string>(isOrganizationId)),
  expectedVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
}

function parseRepositoryManagement(value: unknown) {
  const { action, id: inputId } = resourceFields(value, ['action', 'id'])
  const expectedVersion =
    value && typeof value === 'object' && 'expectedVersion' in value
      ? (value.expectedVersion as number | undefined)
      : undefined
  const currentTarget = { id: inputId, ...organizationScope(value), expectedVersion }
  if (action === 'archive' || action === 'unarchive')
    return { action, target: currentTarget } as const
  if (action === 'set-description') {
    const description =
      value && typeof value === 'object' && 'description' in value ? value.description : undefined
    if (description !== null && (typeof description !== 'string' || description.length > 512))
      throw new Error('描述最多 512 字元')
    return { action, target: currentTarget, description: description?.trim() || null } as const
  }
  if (action === 'set-address')
    return { action, target: currentTarget, ...addressSettings(value) } as const
  if (action !== 'rename') throw new Error('無效的資源操作')
  return { action, target: currentTarget, ...resourceFields(value, ['name']) } as const
}

export const managementOutput = v.union([
  v.object({ status: v.literal('ok') }),
  v.object({
    message: v.string(),
    status: v.picklist(['invalid', 'forbidden', 'conflict', 'unauthenticated']),
  }),
])
const inputSchema = resourceInputSchema(parseRepositoryManagement)
const actions = {
  rename: {
    operationId: 'repository.repository.rename',
    input: inputSchema({
      ...managementTarget,
      action: v.literal('rename'),
      name: resourceFieldSchema,
    }),
  },
  archive: {
    operationId: 'repository.repository.archive',
    input: inputSchema({ ...managementTarget, action: v.literal('archive') }),
  },
  unarchive: {
    operationId: 'repository.repository.unarchive',
    input: inputSchema({ ...managementTarget, action: v.literal('unarchive') }),
  },
  'set-description': {
    operationId: 'repository.repository.setDescription',
    input: inputSchema({
      ...managementTarget,
      action: v.literal('set-description'),
      description: v.nullable(v.string()),
    }),
  },
  'set-address': {
    operationId: 'repository.repository.setAddress',
    input: inputSchema({
      ...managementTarget,
      action: v.literal('set-address'),
      address: v.nullable(v.string()),
      addressRadiusMeters: v.optional(v.nullable(v.number())),
      addressCenter: v.optional(v.unknown()),
      additionalSites: v.optional(v.unknown()),
    }),
  },
}

export const manageRepositoryContract = {
  authentication: 'required',
  http: { method: 'PATCH', path: '/api/repos/$owner/$repo/', status: 200 },
  actions,
  input: v.union([
    actions.rename.input,
    actions.archive.input,
    actions.unarchive.input,
    actions['set-description'].input,
    actions['set-address'].input,
  ]),
  output: managementOutput,
} as const

export function repositoryTarget({
  ownerId,
  repositoryId,
}: {
  ownerId: string
  repositoryId: string
}) {
  return { id: repositoryId, ...(isOrganizationId(ownerId) ? { organizationId: ownerId } : {}) }
}
