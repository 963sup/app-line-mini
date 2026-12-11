import type { RepositoryRole } from '../../../../contracts/index.ts'
export type InvitationRepositories<Scope> = {
  inspectInvitationRepository(
    scope: Scope,
    subject: string,
    ownerId: string,
    repoId: string,
  ): Promise<{
    status: string
    name?: string
    version?: number
    archived?: boolean
    ownerGeneration?: number
  }>
  acceptRepositoryInvitation(
    scope: Scope,
    subject: string,
    ownerId: string,
    repoId: string,
    uid: string,
    version: number,
    role?: RepositoryRole,
  ): Promise<{ status: string }>
  repositoryDirectCollaborators(
    scope: Scope,
    ownerId: string,
  ): Promise<{ repositoryId: string; collaborators: string[] }[]>
}
