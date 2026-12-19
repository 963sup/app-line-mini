import * as v from 'valibot'
import { parsedResourceInput, resourceFieldSchema } from '../../../../../../core/resource/input.ts'
import { parseManageAccessInput } from './manage-access.input.ts'
import { isOrganizationId } from '../../../../../governance/organization/contracts/index.ts'
import { repositoryRoles } from '../../repository-role.ts'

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
        teamIds: v.array(resourceFieldSchema),
        accessVersion: v.number(),
        teamRoles: v.array(
          v.object({
            id: resourceFieldSchema,
            role: v.optional(role),
            incarnation: v.optional(v.string()),
          }),
        ),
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

const actions = {
  inspect: {
    operationId: 'repository.accessPolicy.read',
    input: parsedResourceInput(
      {
        action: v.literal('inspect'),
        organizationId,
        repositoryId: v.optional(resourceFieldSchema),
      },
      parseManageAccessInput,
    ),
    output: policyOutput,
  },
  'set-base': {
    operationId: 'repository.basePermission.set',
    input: parsedResourceInput(
      { ...organization, action: v.literal('set-base'), permission },
      parseManageAccessInput,
    ),
    output: changeOutput,
  },
  grant: {
    operationId: 'repository.teamGrant.grant',
    input: parsedResourceInput(
      { ...organization, ...teamGrant, action: v.literal('grant') },
      parseManageAccessInput,
    ),
    output: changeOutput,
  },
  revoke: {
    operationId: 'repository.teamGrant.revoke',
    input: parsedResourceInput(
      { ...organization, ...teamGrant, action: v.literal('revoke') },
      parseManageAccessInput,
    ),
    output: changeOutput,
  },
  'inspect-direct': {
    operationId: 'repository.directAccess.read',
    input: parsedResourceInput(
      { ...direct, action: v.literal('inspect-direct') },
      parseManageAccessInput,
    ),
    output: directOutput,
  },
  'inspect-people': {
    operationId: 'repository.people.read',
    input: parsedResourceInput(
      { ...direct, action: v.literal('inspect-people') },
      parseManageAccessInput,
    ),
    output: peopleOutput,
  },
  'grant-direct': {
    operationId: 'repository.directAccess.grant',
    input: parsedResourceInput(
      { ...direct, ...person, action: v.literal('grant-direct') },
      parseManageAccessInput,
    ),
    output: changeOutput,
  },
  'revoke-direct': {
    operationId: 'repository.directAccess.revoke',
    input: parsedResourceInput(
      { ...direct, ...person, action: v.literal('revoke-direct') },
      parseManageAccessInput,
    ),
    output: changeOutput,
  },
  'set-role': {
    operationId: 'repository.directRole.set',
    input: parsedResourceInput(
      { ...direct, ...person, action: v.literal('set-role'), role: v.nullable(role) },
      parseManageAccessInput,
    ),
    output: changeOutput,
  },
}

export const manageAccessContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/repository/manage-access', status: 200 },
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
