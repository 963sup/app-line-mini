import * as v from 'valibot'
import { isEnterpriseId, isOrganizationId, isOwnerAccountId } from '../../account-selection.ts'
import type { OwnershipRequest } from './manage-owners.input.ts'

const accountId = v.custom<string>(isOwnerAccountId)
const organizationId = v.custom<string>(isOrganizationId)
const enterpriseId = v.custom<string>(isEnterpriseId)
const expectedVersion = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const requiredName = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120))
const name = v.optional(requiredName)
const userId = v.custom<string>(
  (value) => typeof value === 'string' && !!value.trim() && value.length <= 512,
)
const failure = v.object({
  status: v.picklist(['invalid', 'forbidden', 'conflict', 'last-owner', 'unauthenticated']),
})
const changeOutput = v.union([v.object({ status: v.literal('ok'), version: v.number() }), failure])
const inspectionOutput = v.union([
  v.object({
    status: v.literal('ok'),
    ownership: v.object({
      version: v.number(),
      visible: v.boolean(),
      name: v.optional(v.string()),
      members: v.array(v.string()),
      directOwners: v.array(v.string()),
    }),
  }),
  failure,
])

const actions = {
  createOrganization: {
    operationId: 'account.organization.create',
    input: v.object({
      accountId: organizationId,
      action: v.literal('create'),
      name,
    }),
    output: changeOutput,
  },
  visibilityOrganization: {
    operationId: 'account.organization.setVisibility',
    input: v.object({
      accountId: organizationId,
      action: v.literal('visibility'),
      expectedVersion,
      visible: v.boolean(),
    }),
    output: changeOutput,
  },
  renameOrganization: {
    operationId: 'account.organization.rename',
    input: v.object({
      accountId: organizationId,
      action: v.literal('rename'),
      expectedVersion,
      name: requiredName,
    }),
    output: changeOutput,
  },
  deleteOrganization: {
    operationId: 'account.organization.delete',
    input: v.object({
      accountId: organizationId,
      action: v.literal('delete'),
      expectedVersion,
    }),
    output: changeOutput,
  },
  inspectOrganization: {
    operationId: 'account.organization.inspect',
    input: v.object({
      accountId: organizationId,
      action: v.literal('inspect'),
    }),
    output: inspectionOutput,
  },
  createEnterprise: {
    operationId: 'account.enterprise.create',
    input: v.object({
      accountId: enterpriseId,
      action: v.literal('create'),
      name,
      organizationId,
    }),
    output: changeOutput,
  },
  visibilityEnterprise: {
    operationId: 'account.enterprise.setVisibility',
    input: v.object({
      accountId: enterpriseId,
      action: v.literal('visibility'),
      expectedVersion,
      visible: v.boolean(),
    }),
    output: changeOutput,
  },
  renameEnterprise: {
    operationId: 'account.enterprise.rename',
    input: v.object({
      accountId: enterpriseId,
      action: v.literal('rename'),
      expectedVersion,
      name: requiredName,
    }),
    output: changeOutput,
  },
  deleteEnterprise: {
    operationId: 'account.enterprise.delete',
    input: v.object({
      accountId: enterpriseId,
      action: v.literal('delete'),
      expectedVersion,
    }),
    output: changeOutput,
  },
  inspectEnterprise: {
    operationId: 'account.enterprise.inspect',
    input: v.object({
      accountId: enterpriseId,
      action: v.literal('inspect'),
    }),
    output: inspectionOutput,
  },
  grant: {
    operationId: 'account.owner.grant',
    input: v.object({
      accountId,
      action: v.literal('grant'),
      expectedVersion,
      userId,
    }),
    output: changeOutput,
  },
  remove: {
    operationId: 'account.owner.remove',
    input: v.object({
      accountId,
      action: v.literal('remove'),
      expectedVersion,
      userId,
    }),
    output: changeOutput,
  },
  transfer: {
    operationId: 'account.owner.transfer',
    input: v.object({
      accountId,
      action: v.literal('transfer'),
      expectedVersion,
      userId,
    }),
    output: changeOutput,
  },
}

export const manageOwnersContract = {
  authentication: 'required',
  http: { method: 'POST', path: '/api/account/manage-owners', status: 200 },
  actions,
  input: v.union([
    actions.createOrganization.input,
    actions.visibilityOrganization.input,
    actions.renameOrganization.input,
    actions.deleteOrganization.input,
    actions.inspectOrganization.input,
    actions.createEnterprise.input,
    actions.visibilityEnterprise.input,
    actions.renameEnterprise.input,
    actions.deleteEnterprise.input,
    actions.inspectEnterprise.input,
    actions.grant.input,
    actions.remove.input,
    actions.transfer.input,
  ]),
  outputFor(input: OwnershipRequest) {
    return input.action === 'inspect' ? inspectionOutput : changeOutput
  },
} as const
