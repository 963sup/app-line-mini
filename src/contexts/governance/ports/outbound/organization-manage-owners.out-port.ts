import type { CompanyProfile } from '../../domain/organization-account-organization.entity.ts'
import type {
  Admission,
  AffiliationRow,
} from '../../domain/organization-structure-admission.policy.ts'
import type { OwnershipAction, OwnershipFacts } from '../../domain/organization-ownership.policy.ts'

export type OwnershipRecord = OwnershipFacts & { version: number }
type ChangeResult =
  | { status: 'ok'; version: number }
  | { status: 'invalid' | 'forbidden' | 'conflict' | 'last-owner' }
type ChangeOwnership = (
  subject: string,
  intent: { accountId: string; expectedVersion: number; action: OwnershipAction; userId: string },
) => Promise<ChangeResult>
export type OwnershipServices = {
  admission?: (subject: string, input: Admission) => Promise<ChangeResult>
  create: (
    accountId: string,
    subject: string,
    name?: string,
    organizationId?: string,
    enterpriseId?: string,
  ) => Promise<ChangeResult>
  inspect: (
    accountId: string,
    subject: string,
  ) => Promise<
    | {
        status: 'ok'
        ownership: OwnershipRecord & {
          companyProfile?: CompanyProfile
          name?: string
          visible: boolean
          affiliations?: Array<AffiliationRow>
        }
      }
    | { status: 'forbidden' }
  >
  updateProfile?: (
    subject: string,
    id: string,
    version: number,
    profile: CompanyProfile,
  ) => Promise<ChangeResult>
  setVisibility: (
    subject: string,
    accountId: string,
    version: number,
    visible: boolean,
  ) => Promise<ChangeResult>
  rename: (
    subject: string,
    accountId: string,
    version: number,
    name: string,
  ) => Promise<ChangeResult>
  remove: (subject: string, accountId: string, version: number) => Promise<ChangeResult>
  change: ChangeOwnership
}
