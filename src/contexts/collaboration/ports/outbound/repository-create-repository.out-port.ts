import type {
  RepositoryCreation,
  RepositoryOwner,
} from '../../domain/repository-definition.factory.ts'

/** Source authorization and atomic creation; the writer rechecks the observed owner version. */
export type RepositoryCreationPort = {
  owner: (
    subject: string,
    ownerId: string,
  ) => Promise<{ owner: RepositoryOwner; version?: number } | undefined>
  create: (
    creation: RepositoryCreation,
    subject: string,
    ownerVersion?: number,
    requestId?: string,
  ) => Promise<
    | false
    | {
        id: string
        name: string
        creationLogin?: string
        createdAt?: number
        defaultBranch?: string
      }
  >
}
