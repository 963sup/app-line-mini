/** Platform identities, resolved by the server. */
export type CanReadAccount = (principalId: string, accountId: string) => boolean

export interface MiniAppAccount {
  id: string
  displayName: string
  pictureUrl?: string
}
