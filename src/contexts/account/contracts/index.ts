export type AccountDirectoryEntry = { id: string; name: string; kind: 'User' | 'Enterprise' | 'Organization'; canCreateEnterprise?: boolean }

export type TeamSummary = {
  id: string
  name: string
  ownerAccountId: string
  parentTeamId?: string
}

export { isAccountId, isOrganizationId, isOwnerAccountId, isTeamId, organizationScope, workspaceSelection } from './workspace-selection.ts'
export { ownershipTarget, teamId, versionedAccountTarget, versionedUser } from './ownership-input.ts'

export type PublicProfileSummary = { id: string; displayName: string }
