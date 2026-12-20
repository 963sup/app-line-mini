import type { AccountDirectoryEntry, TeamSummary } from '../../contracts/organization-public.api.ts'
import type { User } from '../../domain/organization-account-user.entity.ts'

/** Membership evidence stays internal. Only the selected account can trigger a team snapshot. */
export interface AccountDirectory {
  personalAccount: (subject: string) => Promise<Pick<User, 'displayName'> | null>
  memberships: (subject: string) => Promise<
    Array<
      Omit<AccountDirectoryEntry, 'enterpriseId' | 'kind' | 'hasOrganizationMembership'> & {
        memberId: string
        kind: 'Enterprise' | 'Organization'
        enterpriseId?: string | null
      }
    >
  >
  /** Optional consumer restriction. IAM always verifies the roster first. */
  canEnterAccount?: (subject: string, memberId: string) => boolean
  listTeams: (
    subject: string,
    accountId: string,
    onListed?: (name: string) => void,
  ) => Promise<Array<TeamSummary>>
}
