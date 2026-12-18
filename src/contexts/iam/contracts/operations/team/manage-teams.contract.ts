import * as v from 'valibot'
import { parsedResourceInput } from '../../../../../core/resource/input.ts'
import { parseManageTeamsInput } from './manage-teams.input.ts'
import { isOwnerAccountId, isTeamId } from '../../account-selection.ts'

const scope = {
  accountId: v.custom<string>(isOwnerAccountId),
  expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
}
const teamId = v.custom<string>(isTeamId)
const enterpriseId = v.custom<string>(isOwnerAccountId)
const name = v.string()

const output = v.union([
  v.object({ status: v.literal('ok'), version: v.number() }),
  v.object({
    status: v.picklist(['invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
  }),
])

const actions = {
  create: {
    operationId: 'account.team.create',
    input: parsedResourceInput(
      {
        ...scope,
        teamId,
        name,
        description: v.optional(v.string()),
        visible: v.optional(v.boolean()),
        parentTeamId: v.optional(teamId),
        action: v.literal('create'),
      },
      parseManageTeamsInput,
    ),
  },
  visibility: {
    operationId: 'account.team.setVisibility',
    input: parsedResourceInput(
      { ...scope, teamId, action: v.literal('visibility'), visible: v.boolean() },
      parseManageTeamsInput,
    ),
  },
  rename: {
    operationId: 'account.team.rename',
    input: parsedResourceInput(
      {
        ...scope,
        teamId,
        name,
        description: v.optional(v.string()),
        action: v.literal('rename'),
      },
      parseManageTeamsInput,
    ),
  },
  delete: {
    operationId: 'account.team.delete',
    input: parsedResourceInput(
      {
        ...scope,
        teamId,
        action: v.literal('delete'),
      },
      parseManageTeamsInput,
    ),
  },
  'set-parent': {
    operationId: 'account.team.setParent',
    input: parsedResourceInput(
      {
        ...scope,
        teamId,
        parentTeamId: v.nullable(teamId),
        action: v.literal('set-parent'),
      },
      parseManageTeamsInput,
    ),
  },
  affiliate: {
    operationId: 'account.enterpriseAffiliation.attach',
    input: parsedResourceInput(
      {
        ...scope,
        enterpriseId,
        action: v.literal('affiliate'),
      },
      parseManageTeamsInput,
    ),
  },
  detach: {
    operationId: 'account.enterpriseAffiliation.detach',
    input: parsedResourceInput(
      {
        ...scope,
        enterpriseId,
        action: v.literal('detach'),
      },
      parseManageTeamsInput,
    ),
  },
  link: {
    operationId: 'account.enterpriseTeamLink.create',
    input: parsedResourceInput(
      {
        ...scope,
        teamId,
        action: v.literal('link'),
      },
      parseManageTeamsInput,
    ),
  },
  unlink: {
    operationId: 'account.enterpriseTeamLink.delete',
    input: parsedResourceInput(
      {
        ...scope,
        teamId,
        action: v.literal('unlink'),
      },
      parseManageTeamsInput,
    ),
  },
}

export const manageTeamsContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/manage-teams', status: 200 },
  actions,
  input: v.union([
    actions.create.input,
    actions.visibility.input,
    actions.rename.input,
    actions.delete.input,
    actions['set-parent'].input,
    actions.affiliate.input,
    actions.detach.input,
    actions.link.input,
    actions.unlink.input,
  ]),
  output,
} as const
