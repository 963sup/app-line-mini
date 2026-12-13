import * as v from 'valibot'
import {
  resourceFieldSchema as id,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'
import { parseInvitationQuery } from './invitation-input.ts'
import { repositoryRoles } from '../../index.ts'

const target = v.object({ ownerId: id, repositoryId: v.optional(id) })
const role = v.picklist(repositoryRoles)
const invitation = v.object({
  ownerId: id,
  repositoryId: v.optional(id),
  uid: v.string(),
  role: v.optional(role),
  viaLink: v.optional(v.literal(true)),
  inviter: id,
  attempt: v.string(),
  createdAt: v.number(),
  expiresAt: v.number(),
  updatedAt: v.number(),
  ownerGeneration: v.number(),
  state: v.picklist(['pending', 'accepted', 'revoked', 'failed', 'expired']),
  reason: v.optional(v.string()),
})
const output = v.union([
  v.object({
    status: v.literal('ok'),
    rows: v.array(
      v.object({
        id: v.string(),
        invitation,
        canAccept: v.boolean(),
        targetName: v.optional(v.string()),
      }),
    ),
    outside: v.array(
      v.object({
        uid: v.string(),
        sources: v.array(v.object({ ownerId: id, repositoryId: id, canManage: v.boolean() })),
      }),
    ),
  }),
  v.object({
    status: v.picklist(['forbidden', 'not-found', 'conflict', 'invalid', 'unauthenticated']),
  }),
])

const actions = {
  inbox: {
    operationId: 'iam.invitation.inbox',
    input: parsedResourceInput({ view: v.literal('inbox') }, parseInvitationQuery),
  },
  governance: {
    operationId: 'iam.invitation.governance',
    input: parsedResourceInput({ view: v.literal('governance'), target }, parseInvitationQuery),
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([actions.inbox.input, actions.governance.input]),
  output: output,
} as const
