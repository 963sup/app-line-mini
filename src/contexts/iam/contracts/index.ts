export {
  isRepositoryRole,
  repositoryRoles,
  type RepositoryRole,
} from '../../relationship/contracts/index.ts'

/** Platform identities, resolved by the server. */
export type CanReadAccount = (principalId: string, accountId: string) => boolean

export interface MiniAppAccount {
  id: string
  displayName: string
  pictureUrl?: string
}
