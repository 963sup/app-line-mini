import type { TeamMemberRole } from '../../domain/organization-membership.aggregate.ts'
/** Team membership changes use the account roster version, including for revocation. */
export type MembershipCommand = {
  action: 'grant' | 'revoke'
  role?: TeamMemberRole
  accountId: string
  expectedVersion: number
  teamId: string
  userId: string
}
