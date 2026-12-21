import type { AffiliationRow } from '../domain/organization-structure-admission.policy.ts'
import type { OwnershipRequest } from '../ports/inbound/organization-manage-owners.in-port.ts'
import { isEnterpriseId } from './organization-account-selection.schema.ts'

export type { AffiliationRow } from '../domain/organization-structure-admission.policy.ts'
export type { AccountDirectoryEntry, TeamSummary } from './organization-public.api.ts'

export {
  isAccountId,
  isOrganizationId,
  isOwnerAccountId,
  isTeamId,
  parseAccountSelectionSearch,
} from './organization-public.api.ts'

export {
  addressBatchLimit,
  type AddressTarget,
  type PublicAddress,
} from '../domain/organization-username-address.vo.ts'
export { isEnterpriseId } from './organization-account-selection.schema.ts'

/** Bind each intent to the snapshot shown to the owner. Authorization stays at the command boundary. */
export function admissionCommands(
  accountId: string,
  version: number,
  rows: Array<AffiliationRow>,
  draft: string,
) {
  type Command = {
    operation: 'create' | 'invite' | AffiliationRow['operations'][number]
    field?: 'create' | 'organization' | 'destination'
    request: (value: string) => OwnershipRequest
  }
  const enterprise = isEnterpriseId(accountId)
  const actions: Array<Command> = enterprise
    ? [
        {
          operation: 'create',
          field: 'create',
          request: (name) => ({
            action: 'create-in-enterprise',
            accountId: 'organization:' + draft,
            enterpriseId: accountId,
            name,
          }),
        },
        {
          operation: 'invite',
          field: 'organization',
          request: (id) => ({
            action: 'admission',
            operation: 'invite',
            accountId: id,
            enterpriseId: accountId,
            expectedVersion: version,
          }),
        },
      ]
    : []
  return [
    { id: accountId, delivery: undefined, actions },
    ...rows.map((row) => ({
      id: row.id,
      delivery: row.delivery,
      actions: row.operations.map((operation): Command => ({
        operation,
        field: operation === 'transfer' ? 'destination' : undefined,
        request: (value) =>
          operation === 'transfer'
            ? {
                action: 'admission',
                operation,
                sourceId: accountId,
                accountId: row.id,
                enterpriseId: value,
                expectedVersion: row.version,
              }
            : {
                action: 'admission',
                operation,
                accountId: enterprise ? row.id : accountId,
                enterpriseId: enterprise ? accountId : row.id,
                expectedVersion: row.version,
              },
      })),
    })),
  ]
}

export { parseUsername } from '../domain/organization-account-addressing.aggregate.ts'
export { parseSlug } from '../../../core/resource/resource-location.core.ts'
