/** Team membership changes use the account roster version, including for revocation. */
export type MembershipCommand = {
  action: 'grant' | 'revoke'
  role?: 'member' | 'maintainer'
  accountId: string
  expectedVersion: number
  teamId: string
  userId: string
}
