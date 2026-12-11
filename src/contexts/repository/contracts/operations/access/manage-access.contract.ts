import * as v from 'valibot'
import {
  resourceFieldSchema as id,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'
import { parseManageAccessInput } from './manage-access.input.ts'
import { isOrganizationId } from '../../../../account/contracts/index.ts'

const role = v.picklist(['read', 'triage', 'write', 'maintain', 'admin'])
const permission = v.picklist(['none', 'read', 'triage', 'write', 'maintain', 'admin'])
const organizationId = v.custom<string>(isOrganizationId)
const organization = { organizationId, expectedVersion: v.number() }
const teamGrant = {
  repositoryId: id,
  teamId: id,
  role: v.optional(role),
  accessVersion: v.optional(v.number()),
}
const direct = { ownerId: id, repositoryId: id }
const person = { uid: id, version: v.number() }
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
    teams: v.array(v.object({ id, name: v.string() })),
    repositories: v.array(
      v.object({
        id,
        name: v.string(),
        teamIds: v.array(id),
        accessVersion: v.number(),
        teamRoles: v.array(
          v.object({ id, role: v.optional(role), incarnation: v.optional(v.string()) }),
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
    directReaders: v.array(id),
    directRoles: v.array(v.object({ uid: id, role })),
    collaborators: v.array(id),
    effectiveAccess: v.array(
      v.object({
        uid: id,
        role,
        sources: v.array(
          v.object({
            source: v.picklist(['owner', 'direct', 'base', 'team']),
            role,
            teamId: v.optional(id),
          }),
        ),
        outsideCollaborator: v.boolean(),
        displayName: v.optional(v.string()),
        avatarUrl: v.optional(v.string()),
      }),
    ),
    outsideCollaborators: v.array(id),
    alsoHasAccess: v.array(id),
    owners: v.array(id),
    basePermission: v.nullable(permission),
    teams: v.array(v.object({ id, name: v.string(), role })),
  }),
  failure,
])
const peopleOutput = v.union([
  v.object({ status: v.literal('ok'), watchers: v.array(id), stargazers: v.array(id) }),
  failure,
])

const actions = {
  inspect: {
    operationId: 'repository.accessPolicy.read',
    input: parsedResourceInput(
      { action: v.literal('inspect'), organizationId, repositoryId: v.optional(id) },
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

export const contract = {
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
  outputFor(input: { action: string }) {
    if (input.action === 'inspect') return policyOutput
    if (input.action === 'inspect-direct') return directOutput
    if (input.action === 'inspect-people') return peopleOutput
    return changeOutput
  },
} as const
