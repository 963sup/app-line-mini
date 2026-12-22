import { governanceScope } from './organization-ownership-input.schema.ts'
import * as v from 'valibot'
import {
  isAccountId,
  isEnterpriseId,
  isOrganizationId,
} from './organization-account-selection.schema.ts'
import type { OwnershipRequest } from '../ports/inbound/organization-manage-owners.in-port.ts'

const { accountId, expectedVersion } = governanceScope
const organizationId = v.pipe(
  v.string(),
  v.startsWith('organization:'),
  v.check((id: string) => isOrganizationId(id)),
)
const enterpriseId = v.pipe(
  v.string(),
  v.startsWith('enterprise:'),
  v.check((id: string) => isEnterpriseId(id)),
)

const requiredName = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120))
const name = v.optional(requiredName)
const userId = v.custom<string>(isAccountId)
const failure = v.object({
  status: v.picklist(['invalid', 'forbidden', 'conflict', 'last-owner', 'unauthenticated']),
})
const changeOutput = v.union([v.object({ status: v.literal('ok'), version: v.number() }), failure])
const inspectionOutput = v.union([
  v.object({
    status: v.literal('ok'),
    ownership: v.object({
      version: v.number(),
      affiliations: v.optional(
        v.array(
          v.object({
            id: v.string(),
            version: v.number(),
            delivery: v.optional(v.number()),
            operations: v.array(v.picklist(['approve', 'cancel', 'resend', 'confirm', 'transfer'])),
          }),
        ),
      ),
      visible: v.boolean(),
      name: v.optional(v.string()),
      members: v.array(v.string()),
      directOwners: v.array(v.string()),
    }),
  }),
  failure,
])

const actions = {
  createInEnterprise: {
    operationId: 'organization.organization.createInEnterprise',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('create-in-enterprise'),
      enterpriseId,
      name: requiredName,
    }),
    output: changeOutput,
  },
  admission: {
    operationId: 'organization.enterpriseAffiliation.manage',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('admission'),
      enterpriseId,
      expectedVersion,
      operation: v.picklist(['invite', 'cancel', 'resend', 'approve', 'confirm']),
    }),
    output: changeOutput,
  },
  transferOrganization: {
    operationId: 'organization.enterpriseAffiliation.transfer',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('admission'),
      enterpriseId,
      sourceId: enterpriseId,
      expectedVersion,
      operation: v.literal('transfer'),
    }),
    output: changeOutput,
  },
  createOrganization: {
    operationId: 'account.organization.create',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('create'),
      name,
    }),
    output: changeOutput,
  },
  visibilityOrganization: {
    operationId: 'account.organization.setVisibility',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('visibility'),
      expectedVersion,
      visible: v.boolean(),
    }),
    output: changeOutput,
  },
  renameOrganization: {
    operationId: 'account.organization.rename',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('rename'),
      expectedVersion,
      name: requiredName,
    }),
    output: changeOutput,
  },
  deleteOrganization: {
    operationId: 'account.organization.delete',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('delete'),
      expectedVersion,
    }),
    output: changeOutput,
  },
  inspectOrganization: {
    operationId: 'account.organization.inspect',
    input: v.strictObject({
      accountId: organizationId,
      action: v.literal('inspect'),
    }),
    output: inspectionOutput,
  },
  createEnterprise: {
    operationId: 'account.enterprise.create',
    input: v.strictObject({
      accountId: enterpriseId,
      action: v.literal('create'),
      name,
      organizationId,
    }),
    output: changeOutput,
  },
  visibilityEnterprise: {
    operationId: 'account.enterprise.setVisibility',
    input: v.strictObject({
      accountId: enterpriseId,
      action: v.literal('visibility'),
      expectedVersion,
      visible: v.boolean(),
    }),
    output: changeOutput,
  },
  renameEnterprise: {
    operationId: 'account.enterprise.rename',
    input: v.strictObject({
      accountId: enterpriseId,
      action: v.literal('rename'),
      expectedVersion,
      name: requiredName,
    }),
    output: changeOutput,
  },
  deleteEnterprise: {
    operationId: 'account.enterprise.delete',
    input: v.strictObject({
      accountId: enterpriseId,
      action: v.literal('delete'),
      expectedVersion,
    }),
    output: changeOutput,
  },
  inspectEnterprise: {
    operationId: 'account.enterprise.inspect',
    input: v.strictObject({
      accountId: enterpriseId,
      action: v.literal('inspect'),
    }),
    output: inspectionOutput,
  },
  grant: {
    operationId: 'account.owner.grant',
    input: v.strictObject({
      accountId,
      action: v.literal('grant'),
      expectedVersion,
      userId,
    }),
    output: changeOutput,
  },
  remove: {
    operationId: 'account.owner.remove',
    input: v.strictObject({
      accountId,
      action: v.literal('remove'),
      expectedVersion,
      userId,
    }),
    output: changeOutput,
  },
  transfer: {
    operationId: 'account.owner.transfer',
    input: v.strictObject({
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
  http: { method: 'POST', path: '/api/account/ownerships', status: 200 },
  actions,
  input: v.union([
    actions.createInEnterprise.input,
    actions.admission.input,
    actions.transferOrganization.input,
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
