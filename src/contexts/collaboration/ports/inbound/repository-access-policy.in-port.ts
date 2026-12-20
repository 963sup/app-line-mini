import type { RepositoryRole } from '../../contracts/repository-public.api.ts'
import type { BasePermission } from '../outbound/repository-manage-access.out-port.ts'

/** Organization policy changes require the inspected version. Team grants also identify their target repository. */
export type SetBasePermission = { expectedVersion: number; permission: BasePermission }
export type ChangeTeamGrant = {
  expectedVersion: number
  repositoryId: string
  teamId: string
  role?: RepositoryRole
  accessVersion?: number
}

export type OrganizationAccessRequest = { organizationId: string } & (
  | { action: 'inspect'; repositoryId?: string }
  | ({ action: 'set-base' } & SetBasePermission)
  | ({ action: 'grant' | 'revoke' } & ChangeTeamGrant)
)
