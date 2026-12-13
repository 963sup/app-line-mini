import * as v from 'valibot'
import {
  resourceFieldSchema as id,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'
import { resourceFields } from '../../../../../core/resource/input.ts'
import { coordinates } from '../../../../../core/resource/coordinates.ts'
import { organizationScope, isOrganizationId } from '../../../../account/contracts/index.ts'
import { repositoryAddress } from '../../../domain/repository/repository.ts'

const target = {
  id,
  organizationId: v.optional(v.custom<string>(isOrganizationId)),
  expectedVersion: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
}

function parseRepositoryManagement(value: unknown) {
  const { action, id } = resourceFields(value, ['action', 'id'])
  const expectedVersion =
    value && typeof value === 'object' && 'expectedVersion' in value
      ? (value.expectedVersion as number | undefined)
      : undefined
  const target = { id, ...organizationScope(value), expectedVersion }
  if (action === 'delete' || action === 'archive' || action === 'unarchive')
    return { action, target } as const
  if (action === 'set-description') {
    const description =
      value && typeof value === 'object' && 'description' in value ? value.description : undefined
    if (description !== null && (typeof description !== 'string' || description.length > 512))
      throw new Error('描述最多 512 字元')
    return { action, target, description: description?.trim() || null } as const
  }
  if (action === 'set-address') {
    const address = repositoryAddress(
      value && typeof value === 'object' && 'address' in value ? value.address : undefined,
    )
    const radius =
      value && typeof value === 'object' && 'addressRadiusMeters' in value
        ? value.addressRadiusMeters
        : null
    const center =
      value && typeof value === 'object' && 'addressCenter' in value ? value.addressCenter : address
    if (
      radius !== null &&
      (typeof radius !== 'number' ||
        !Number.isSafeInteger(radius) ||
        radius <= 0 ||
        !address ||
        typeof center !== 'string' ||
        center.length > 512 ||
        !coordinates(center))
    )
      throw new Error('物理圍籬需要有效的中心座標及大於 0 的整數半徑')
    return {
      action,
      target,
      address,
      addressRadiusMeters: radius,
      addressCenter: radius !== null && typeof center === 'string' ? center.trim() : null,
    } as const
  }
  if (action !== 'rename') throw new Error('無效的資源操作')
  return { action, target, ...resourceFields(value, ['name']) } as const
}

const output = v.object({
  status: v.picklist(['ok', 'invalid', 'forbidden', 'conflict', 'unauthenticated']),
})

const actions = {
  rename: {
    operationId: 'repository.repository.rename',
    input: parsedResourceInput(
      { ...target, action: v.literal('rename'), name: id },
      parseRepositoryManagement,
    ),
  },
  delete: {
    operationId: 'repository.repository.delete',
    input: parsedResourceInput(
      { ...target, action: v.literal('delete') },
      parseRepositoryManagement,
    ),
  },
  archive: {
    operationId: 'repository.repository.archive',
    input: parsedResourceInput(
      { ...target, action: v.literal('archive') },
      parseRepositoryManagement,
    ),
  },
  unarchive: {
    operationId: 'repository.repository.unarchive',
    input: parsedResourceInput(
      { ...target, action: v.literal('unarchive') },
      parseRepositoryManagement,
    ),
  },
  'set-description': {
    operationId: 'repository.repository.setDescription',
    input: parsedResourceInput(
      { ...target, action: v.literal('set-description'), description: v.nullable(v.string()) },
      parseRepositoryManagement,
    ),
  },
  'set-address': {
    operationId: 'repository.repository.setAddress',
    input: parsedResourceInput(
      {
        ...target,
        action: v.literal('set-address'),
        address: v.nullable(v.string()),
        addressRadiusMeters: v.optional(v.nullable(v.number())),
        addressCenter: v.optional(v.unknown()),
      },
      parseRepositoryManagement,
    ),
  },
}

export const contract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/repository/manage', status: 200 },
  actions,
  input: v.union([
    actions.rename.input,
    actions.delete.input,
    actions.archive.input,
    actions.unarchive.input,
    actions['set-description'].input,
    actions['set-address'].input,
  ]),
  output: output,
} as const
