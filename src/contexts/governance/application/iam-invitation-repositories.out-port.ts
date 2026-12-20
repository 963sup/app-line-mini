import type { RepositoryRole } from '../domain/iam-authorization-role.model.ts'

export type InvitationRepositories<TScope> = {
  permitsDirectRole: (organization: boolean, role: RepositoryRole) => boolean
  inspectInvitationRepository: (
    scope: TScope,
    subject: string,
    ownerId: string,
    repoId: string,
  ) => Promise<{
    status: string
    name?: string
    version?: number
    archived?: boolean
    ownerGeneration?: number
  }>
  acceptRepositoryInvitation: (
    scope: TScope,
    subject: string,
    ownerId: string,
    repoId: string,
    uid: string,
    version: number,
    role?: RepositoryRole,
  ) => Promise<{ status: string }>
  repositoryDirectCollaborators: (
    scope: TScope,
    ownerId: string,
  ) => Promise<Array<{ repositoryId: string; collaborators: Array<string> }>>
}
