/** Only the holder of the claimed attempt may complete or reschedule identity deletion. */
export type IdentityDeletionDelivery = {
  claim: (uid: string) => Promise<number | undefined>
  complete: (uid: string, attempt: number) => Promise<void>
  retry: (uid: string, attempt: number) => Promise<void>
  deleteIdentity: (uid: string) => Promise<void>
}
