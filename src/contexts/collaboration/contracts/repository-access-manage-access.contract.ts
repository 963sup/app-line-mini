import { tryResourceInput } from '../../../core/resource/resource-input.core.ts'
import { resourceFieldSchema } from './repository-resource-fields.schema.ts'
import * as v from 'valibot'
import { parseManageAccessInput } from './repository-manage-access-input.schema.ts'
import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'
import { repositoryRoles } from './repository-role.schema.ts'

const role = v.picklist(repositoryRoles)
const permission = v.picklist(['none', ...repositoryRoles])
const organizationId = v.custom<string>(isOrganizationId)
const organization = { organizationId, expectedVersion: v.number() }
const teamGrant = {
  repositoryId: resourceFieldSchema,
  teamId: resourceFieldSchema,
  role: v.optional(role),
  accessVersion: v.optional(v.number()),
}
const direct = { ownerId: resourceFieldSchema, repositoryId: resourceFieldSchema }
const person = { uid: resourceFieldSchema, version: v.number() }
const failure = v.object({
  status: v.picklist(['forbidden', 'not-found', 'conflict', 'invalid', 'unauthenticated']),
})
const changeOutput = v.object({
  status: v.picklist(['ok', 'invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
})
const policyOutput = v.union([
  v.object({
    status: v.literal('ok'),
    version: v.number(),
    permission,
    teams: v.array(v.object({ id: resourceFieldSchema, name: v.string() })),
    repositories: v.array(
      v.object({
        id: resourceFieldSchema,
        name: v.string(),
        accessVersion: v.number(),
        teamRoles: v.array(v.object({ id: resourceFieldSchema, role })),
      }),
    ),
  }),
  failure,
])
const directOutput = v.union([
  v.object({
    status: v.literal('ok'),
    name: v.string(),
    ownerGeneration: v.number(),
    archived: v.boolean(),
    version: v.number(),
    directReaders: v.array(resourceFieldSchema),
    directRoles: v.array(v.object({ uid: resourceFieldSchema, role })),
    collaborators: v.array(resourceFieldSchema),
    effectiveAccess: v.array(
      v.object({
        uid: resourceFieldSchema,
        role,
        sources: v.array(
          v.object({
            source: v.picklist(['owner', 'direct', 'base', 'team', 'internal']),
            role,
            teamId: v.optional(resourceFieldSchema),
          }),
        ),
        outsideCollaborator: v.boolean(),
        displayName: v.optional(v.string()),
        avatarUrl: v.optional(v.string()),
      }),
    ),
    outsideCollaborators: v.array(resourceFieldSchema),
    alsoHasAccess: v.array(resourceFieldSchema),
    owners: v.array(resourceFieldSchema),
    basePermission: v.nullable(permission),
    teams: v.array(v.object({ id: resourceFieldSchema, name: v.string(), role })),
  }),
  failure,
])
const peopleOutput = v.union([
  v.object({
    status: v.literal('ok'),
    watchers: v.array(resourceFieldSchema),
    stargazers: v.array(resourceFieldSchema),
  }),
  failure,
])

const readAccess = tryResourceInput(parseManageAccessInput)
function inputSchema<const T extends v.ObjectEntries>(entries: T) {
  return v.pipe(
    v.strictObject(entries),
    v.transform((value) => readAccess(value)),
    v.guard((value) => value !== undefined, '無效的授權操作'),
  )
}
const actions = {
  inspect: {
    operationId: 'repository.accessPolicy.read',
    input: inputSchema({
      action: v.literal('inspect'),
      organizationId,
      repositoryId: v.optional(resourceFieldSchema),
    }),
    output: policyOutput,
  },
  'set-base': {
    operationId: 'repository.basePermission.set',
    input: inputSchema({ ...organization, action: v.literal('set-base'), permission }),
    output: changeOutput,
  },
  grant: {
    operationId: 'repository.teamGrant.grant',
    input: inputSchema({ ...organization, ...teamGrant, action: v.literal('grant') }),
    output: changeOutput,
  },
  revoke: {
    operationId: 'repository.teamGrant.revoke',
    input: inputSchema({ ...organization, ...teamGrant, action: v.literal('revoke') }),
    output: changeOutput,
  },
  'inspect-direct': {
    operationId: 'repository.directAccess.read',
    input: inputSchema({ ...direct, action: v.literal('inspect-direct') }),
    output: directOutput,
  },
  'inspect-people': {
    operationId: 'repository.people.read',
    input: inputSchema({ ...direct, action: v.literal('inspect-people') }),
    output: peopleOutput,
  },
  'grant-direct': {
    operationId: 'repository.directAccess.grant',
    input: inputSchema({ ...direct, ...person, action: v.literal('grant-direct') }),
    output: changeOutput,
  },
  'revoke-direct': {
    operationId: 'repository.directAccess.revoke',
    input: inputSchema({ ...direct, ...person, action: v.literal('revoke-direct') }),
    output: changeOutput,
  },
  'set-role': {
    operationId: 'repository.directRole.set',
    input: inputSchema({
      ...direct,
      ...person,
      action: v.literal('set-role'),
      role: v.nullable(role),
    }),
    output: changeOutput,
  },
}

export const manageAccessContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/repository/access', status: 200 },
  actions,
  input: v.union([
    actions.inspect.input,
    actions['set-base'].input,
    actions.grant.input,
    actions.revoke.input,
    actions['inspect-direct'].input,
    actions['inspect-people'].input,
    actions['grant-direct'].input,
    actions['revoke-direct'].input,
    actions['set-role'].input,
  ]),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
} as const
