import * as v from 'valibot'
import { invitationResourceId, invitationTarget } from './iam-invitation-input.schema.ts'
import { repositoryRoles } from './iam-public.api.ts'
import type { InvitationCommand } from '../ports/inbound/iam-invitations.in-port.ts'

const role = v.picklist(repositoryRoles)
const attempt = v.pipe(v.string(), v.regex(/^[0-9a-f-]{36}$/))
const token = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const invitationId = token
const failure = v.object({
  status: v.picklist(['forbidden', 'not-found', 'conflict', 'invalid', 'unauthenticated']),
})
const linkFields = { ownerId: invitationResourceId, repositoryId: invitationResourceId }
const accepted = v.object({
  status: v.literal('ok'),
  ...linkFields,
  accepted: v.literal(true),
  name: v.optional(v.undefined()),
  expiresAt: v.optional(v.undefined()),
})
const changeOutput = v.union([
  v.object({
    status: v.literal('ok'),
    ownerId: v.optional(v.undefined()),
    repositoryId: v.optional(v.undefined()),
    accepted: v.optional(v.undefined()),
    name: v.optional(v.undefined()),
    expiresAt: v.optional(v.undefined()),
  }),
  failure,
])
const previewOutput = v.union([
  accepted,
  v.object({
    status: v.literal('ok'),
    ...linkFields,
    accepted: v.optional(v.undefined()),
    name: v.string(),
    expiresAt: v.number(),
  }),
  failure,
])
const redeemOutput = v.union([accepted, failure])

const actions = {
  send: {
    operationId: 'iam.invitation.send',
    input: v.object({
      action: v.literal('send'),
      target: invitationTarget,
      uid: invitationResourceId,
      attempt,
      role: v.exactOptional(role),
      previous: v.exactOptional(attempt),
    }),
    output: changeOutput,
  },
  createLink: {
    operationId: 'iam.invitation.createLink',
    input: v.object({
      action: v.literal('create-link'),
      target: v.object({ ownerId: invitationResourceId, repositoryId: invitationResourceId }),
      token,
      attempt,
    }),
    output: changeOutput,
  },
  previewLink: {
    operationId: 'iam.invitation.previewLink',
    input: v.object({ action: v.literal('preview-link'), token }),
    output: previewOutput,
  },
  redeemLink: {
    operationId: 'iam.invitation.redeemLink',
    input: v.object({ action: v.literal('redeem-link'), token }),
    output: redeemOutput,
  },
  accept: {
    operationId: 'iam.invitation.accept',
    input: v.object({ action: v.literal('accept'), id: invitationId, attempt }),
    output: changeOutput,
  },
  revoke: {
    operationId: 'iam.invitation.revoke',
    input: v.object({ action: v.literal('revoke'), id: invitationId, attempt }),
    output: changeOutput,
  },
}

export const manageInvitationContract = {
  authentication: 'required',
  actions,
  input: v.variant('action', [
    actions.send.input,
    actions.createLink.input,
    actions.previewLink.input,
    actions.redeemLink.input,
    actions.accept.input,
    actions.revoke.input,
  ]),
  outputFor(input: InvitationCommand) {
    if (input.action === 'preview-link') return previewOutput
    if (input.action === 'redeem-link') return redeemOutput
    return changeOutput
  },
} as const
