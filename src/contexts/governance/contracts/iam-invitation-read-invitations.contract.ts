import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { invitationTarget } from './iam-invitation-input.schema.ts'
import { repositoryRoles } from './iam-public.api.ts'

const role = v.picklist(repositoryRoles)
const invitation = v.object({
  ownerId: resourceFieldSchema,
  repositoryId: v.optional(resourceFieldSchema),
  uid: v.string(),
  role: v.optional(role),
  viaLink: v.optional(v.literal(true)),
  inviter: resourceFieldSchema,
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
        sources: v.array(
          v.object({
            ownerId: resourceFieldSchema,
            repositoryId: resourceFieldSchema,
            canManage: v.boolean(),
          }),
        ),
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
    input: v.object({ view: v.literal('inbox') }),
  },
  governance: {
    operationId: 'iam.invitation.governance',
    input: v.object({ view: v.literal('governance'), target: invitationTarget }),
  },
}

export const readInvitationsContract = {
  authentication: 'required',
  actions,
  input: v.variant('view', [actions.inbox.input, actions.governance.input]),
  output,
} as const
