import { validHomepage } from '../domain/repository-definition.factory.ts'
import {
  featurePatch,
  publicationPolicy,
  repositoryDetailFields,
  repositoryFeatureInput,
  repositoryIdentityFields,
} from './repository-projection.schema.ts'
import { isInputRecord } from '../../../core/operation/operation-record.core.ts'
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

const descriptionSchema = v.nullable(
  v.pipe(
    v.string(),
    v.maxLength(512),
    v.transform((x) => x.trim() || null),
  ),
)
const metadata = {
  description: v.optional(descriptionSchema),
  homepage: v.optional(v.nullable(v.pipe(v.string(), v.trim(), v.check(validHomepage)))),
}
const updates = { ...metadata, archived: v.optional(v.boolean()) }
const revisionPolicy = {
  ...publicationPolicy,
  web_commit_signoff_required: v.optional(v.literal(false)),
  security_and_analysis: v.optional(v.strictObject({})),
  pull_request_creation_policy: v.optional(
    v.never('Eligibility depends on the current grant on both sites'),
  ),
  default_branch: v.optional(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(128))),
  is_template: v.optional(v.boolean()),
  requestId: v.optional(v.pipe(v.string(), v.uuid())),
  expectedHeadCommitId: v.optional(resourceFieldSchema),
}
const settings = v.strictObject({
  ...revisionPolicy,
  ...repositoryFeatureInput,
  name: v.optional(resourceFieldSchema),
  ...updates,
  expectedVersion: managementTarget.expectedVersion,
})
const addressKeys = [
  'address',
  'addressCenter',
  'addressRadiusMeters',
  'additionalSites',
  'expectedVersion',
]
const publication = {
  private: v.optional(v.boolean()),
  visibility: v.optional(v.picklist(['private', 'public'])),
  visibilityVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(2147483646)),
}
function validPublication(input: { private?: boolean; visibility?: string }) {
  return (
    (input.private !== undefined || input.visibility !== undefined) &&
    (input.private === undefined ||
      input.visibility === undefined ||
      input.private === (input.visibility === 'private'))
  )
}
export function repositoryPatch(body: unknown) {
  if (isInputRecord(body) && ('private' in body || 'visibility' in body)) {
    const parsed = v.parse(v.strictObject(publication), body)
    if (!validPublication(parsed)) throw Error('Ambiguous visibility')
    return { action: 'publish' as const, ...parsed }
  }
  if (
    isInputRecord(body) &&
    'address' in body &&
    Object.keys(body).every((key) => addressKeys.includes(key))
  )
    return { ...body, action: 'set-address' as const }
  const parsed = v.parse(settings, body)
  if (parsed.default_branch !== undefined || parsed.is_template !== undefined) {
    const branch = parsed.default_branch !== undefined
    const keys = branch
      ? ['default_branch', 'expectedHeadCommitId', 'requestId']
      : ['is_template', 'expectedVersion', 'requestId']
    if (
      !parsed.requestId ||
      Object.keys(parsed).some((k) => !keys.includes(k)) ||
      keys.some((k) => !Object.hasOwn(parsed, k))
    )
      throw Error('Expected one versioned revision operation')
    return { ...parsed, action: 'update-settings' as const }
  }
  if (parsed.requestId !== undefined || parsed.expectedHeadCommitId !== undefined)
    throw Error('Unexpected revision identity')

  if (featurePatch(parsed)) {
    if (
      parsed.expectedVersion === undefined ||
      parsed.archived !== undefined ||
      parsed.name !== undefined
    )
      throw Error('Feature changes require an independent versioned settings write')
    return { ...parsed, action: 'update-settings' as const }
  }
  if (
    parsed.archived !== undefined &&
    parsed.expectedVersion === undefined &&
    (parsed.name !== undefined || parsed.description !== undefined || parsed.homepage !== undefined)
  )
    throw Error('Combined archive changes require an observed version')
  if (parsed.name !== undefined) return { ...parsed, action: 'rename' as const }
  if (parsed.archived !== undefined)
    return { ...parsed, action: parsed.archived ? ('archive' as const) : ('unarchive' as const) }
  if (parsed.description !== undefined || parsed.homepage !== undefined)
    return { ...parsed, action: 'update-settings' as const }
  throw Error('Missing repository fields')
}

function parseRepositoryManagement(value: unknown) {
  const { action, id: inputId } = resourceFields(value, ['action', 'id'])
  const expectedVersion =
    value && typeof value === 'object' && 'expectedVersion' in value
      ? (value.expectedVersion as number | undefined)
      : undefined
  const currentTarget = { id: inputId, ...organizationScope(value), expectedVersion }
  if (action === 'archive' || action === 'unarchive')
    return {
      action,
      target: currentTarget,
      ...v.parse(v.object(metadata), value),
    } as const
  if (action === 'update-settings') {
    const revision = v.parse(v.object(revisionPolicy), value)
    if (revision.requestId) {
      if (revision.default_branch !== undefined && revision.expectedHeadCommitId)
        return {
          action: 'set-default-branch',
          branch: revision.default_branch,
          expectedHeadCommitId: revision.expectedHeadCommitId,
          requestId: revision.requestId,
        } as const
      if (revision.is_template !== undefined && expectedVersion !== undefined)
        return {
          action: 'set-template',
          enabled: revision.is_template,
          expectedVersion,
          requestId: revision.requestId,
        } as const
      throw Error('Missing revision precondition')
    }
    const patch = v.parse(v.object({ ...metadata, ...repositoryFeatureInput }), value)
    const features = featurePatch(patch)
    if (features) {
      if (expectedVersion === undefined) throw Error('Missing settings version')
      return {
        action,
        target: currentTarget,
        features,
        description: patch.description,
        homepage: patch.homepage,
      } as const
    }
    if (patch.description === undefined && patch.homepage === undefined)
      throw Error('Missing metadata')
    return { action, target: currentTarget, ...patch } as const
  }
  if (action === 'set-address')
    return { action, target: currentTarget, ...addressSettings(value) } as const
  if (action !== 'rename') throw new Error('無效的資源操作')
  return {
    action,
    target: currentTarget,
    ...resourceFields(value, ['name']),
    ...v.parse(v.object(updates), value),
  } as const
}

export const managementOutput = v.union([
  v.object({ status: v.literal('ok') }),
  v.object({
    message: v.string(),
    status: v.picklist([
      'invalid',
      'forbidden',
      'conflict',
      'unauthenticated',
      'not-found',
      'limit',
    ]),
  }),
])
const inputSchema = resourceInputSchema(parseRepositoryManagement)
const actions = {
  publish: {
    operationId: 'repository.repository.publish',
    input: v.pipe(
      v.strictObject({
        id: managementTarget.id,
        organizationId: managementTarget.organizationId,
        action: v.literal('publish'),
        ...publication,
      }),
      v.check((input) => validPublication(input)),
      v.transform((input) => ({
        ...input,
        visible: input.visibility === 'public' || input.private === false,
      })),
    ),
  },
  rename: {
    operationId: 'repository.repository.rename',
    input: inputSchema({
      ...managementTarget,
      action: v.literal('rename'),
      ...updates,
      name: resourceFieldSchema,
    }),
  },
  archive: {
    operationId: 'repository.repository.archive',
    input: inputSchema({ ...managementTarget, ...updates, action: v.literal('archive') }),
  },
  unarchive: {
    operationId: 'repository.repository.unarchive',
    input: inputSchema({ ...managementTarget, ...updates, action: v.literal('unarchive') }),
  },
  'update-settings': {
    operationId: 'repository.repository.updateSettings',
    input: inputSchema({
      ...managementTarget,
      action: v.literal('update-settings'),
      ...repositoryFeatureInput,
      ...revisionPolicy,
      ...metadata,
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
  patchFields: [...Object.keys(settings.entries), ...addressKeys, ...Object.keys(publication)],
  actions,
  input: v.union([
    actions.publish.input,
    actions.rename.input,
    actions.archive.input,
    actions.unarchive.input,
    actions['update-settings'].input,
    actions['set-address'].input,
  ]),
  output: v.union([
    v.object({ status: v.literal('ok'), ...repositoryIdentityFields, ...repositoryDetailFields }),
    managementOutput.options[1],
  ]),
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
