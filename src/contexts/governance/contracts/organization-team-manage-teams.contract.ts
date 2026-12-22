import { tryResourceInput } from '../../../core/resource/resource-input.core.ts'
import {
  teamChangeOutput as output,
  governanceScope as scope,
} from './organization-ownership-input.schema.ts'
import * as v from 'valibot'
import { parseManageTeamsInput } from './organization-manage-teams-input.schema.ts'
import { isOwnerAccountId, isTeamId } from './organization-account-selection.schema.ts'

const teamId = v.custom<string>(isTeamId)
const enterpriseId = v.custom<string>(isOwnerAccountId)
const name = v.string()

const readTeamCommand = tryResourceInput(parseManageTeamsInput)
function inputSchema<const TEntries extends v.ObjectEntries>(entries: TEntries) {
  return v.pipe(
    v.looseObject(entries),
    v.transform((value) => readTeamCommand(value)),
    v.guard((value) => value !== undefined, '無效的操作輸入'),
  )
}
const actions = {
  'creation-policy': {
    operationId: 'account.team.setCreationPolicy',
    input: inputSchema({
      ...scope,
      action: v.literal('creation-policy'),
      membersCanCreateTeams: v.boolean(),
    }),
  },
  create: {
    operationId: 'account.team.create',
    input: inputSchema({
      ...scope,
      teamId,
      name,
      description: v.optional(v.string()),
      visible: v.optional(v.boolean()),
      parentTeamId: v.optional(teamId),
      action: v.literal('create'),
    }),
  },
  visibility: {
    operationId: 'account.team.setVisibility',
    input: inputSchema({ ...scope, teamId, action: v.literal('visibility'), visible: v.boolean() }),
  },
  rename: {
    operationId: 'account.team.rename',
    input: inputSchema({
      ...scope,
      teamId,
      name,
      description: v.optional(v.string()),
      action: v.literal('rename'),
      notifications: v.optional(v.boolean()),
    }),
  },
  delete: {
    operationId: 'account.team.delete',
    input: inputSchema({
      ...scope,
      teamId,
      action: v.literal('delete'),
    }),
  },
  'set-parent': {
    operationId: 'account.team.setParent',
    input: inputSchema({
      ...scope,
      teamId,
      parentTeamId: v.nullable(teamId),
      action: v.literal('set-parent'),
      review: v.optional(v.picklist(['request', 'approve', 'reject', 'cancel'])),
    }),
  },
  affiliate: {
    operationId: 'account.enterpriseAffiliation.attach',
    input: inputSchema({
      ...scope,
      enterpriseId,
      action: v.literal('affiliate'),
    }),
  },
  detach: {
    operationId: 'account.enterpriseAffiliation.detach',
    input: inputSchema({
      ...scope,
      enterpriseId,
      action: v.literal('detach'),
    }),
  },
  link: {
    operationId: 'account.enterpriseTeamLink.create',
    input: inputSchema({
      ...scope,
      teamId,
      action: v.literal('link'),
    }),
  },
  unlink: {
    operationId: 'account.enterpriseTeamLink.delete',
    input: inputSchema({
      ...scope,
      teamId,
      action: v.literal('unlink'),
    }),
  },
}

export const manageTeamsContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/teams', status: 200 },
  actions,
  input: v.union([
    actions['creation-policy'].input,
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
