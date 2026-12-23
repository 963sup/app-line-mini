import type { CompanyProfile } from '../../domain/organization-account-organization.entity.ts'
import type { Admission } from '../../domain/organization-structure-admission.policy.ts'
/** Direct-owner intent. Existing accounts carry the version the actor inspected. */
type OwnerCommand =
  | Admission
  | { action: 'create-in-enterprise'; accountId: string; enterpriseId: string; name: string }
  | { action: 'create'; accountId: string; name?: string; organizationId?: string }
  | {
      action: 'company-profile'
      accountId: string
      expectedVersion: number
      profile: CompanyProfile
    }
  | { action: 'visibility'; accountId: string; expectedVersion: number; visible: boolean }
  | { action: 'rename'; accountId: string; expectedVersion: number; name: string }
  | { action: 'delete'; accountId: string; expectedVersion: number }
  | {
      action: 'grant' | 'remove' | 'transfer'
      accountId: string
      expectedVersion: number
      userId: string
    }

export type OwnershipRequest = OwnerCommand | { action: 'inspect'; accountId: string }
