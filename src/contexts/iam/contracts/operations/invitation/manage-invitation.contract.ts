import * as v from 'valibot'
import {
  resourceFieldSchema as id,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'
import { parseInvitationCommand } from './invitation-input.ts'
import type { InvitationCommand } from '../../index.ts'

const target = v.object({ ownerId: id, repositoryId: v.optional(id) })
const role = v.picklist(['read', 'triage', 'write', 'maintain', 'admin'])
const attempt = v.pipe(v.string(), v.regex(/^[0-9a-f-]{36}$/))
const token = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const invitationId = token
const failure = v.object({
  status: v.picklist(['forbidden', 'not-found', 'conflict', 'invalid', 'unauthenticated']),
})
const linkFields = { ownerId: id, repositoryId: id }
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
    input: parsedResourceInput(
      {
        action: v.literal('send'),
        target,
        uid: id,
        attempt,
        role: v.optional(role),
        previous: v.optional(v.string()),
      },
      parseInvitationCommand,
    ),
    output: changeOutput,
  },
  createLink: {
    operationId: 'iam.invitation.createLink',
    input: parsedResourceInput(
      {
        action: v.literal('create-link'),
        target: v.object({ ownerId: id, repositoryId: id }),
        token,
        attempt,
      },
      parseInvitationCommand,
    ),
    output: changeOutput,
  },
  previewLink: {
    operationId: 'iam.invitation.previewLink',
    input: parsedResourceInput(
      { action: v.literal('preview-link'), token },
      parseInvitationCommand,
    ),
    output: previewOutput,
  },
  redeemLink: {
    operationId: 'iam.invitation.redeemLink',
    input: parsedResourceInput({ action: v.literal('redeem-link'), token }, parseInvitationCommand),
    output: redeemOutput,
  },
  accept: {
    operationId: 'iam.invitation.accept',
    input: parsedResourceInput(
      { action: v.literal('accept'), id: invitationId, attempt },
      parseInvitationCommand,
    ),
    output: changeOutput,
  },
  revoke: {
    operationId: 'iam.invitation.revoke',
    input: parsedResourceInput(
      { action: v.literal('revoke'), id: invitationId, attempt },
      parseInvitationCommand,
    ),
    output: changeOutput,
  },
}

export const contract = {
  authentication: 'required',
  actions,
  input: v.union([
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
