export type TransferIntent = {
  subject: string
  repositoryId: string
  sourceOwnerId: string
  destinationOwnerId: string
  requestId: string
}
export type Transfer = (
  intent: TransferIntent,
  sourceVersion: number | null,
  destinationVersion: number | null,
) => Promise<boolean>
