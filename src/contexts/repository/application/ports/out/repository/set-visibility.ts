export type VisibilityChange = {
  id: string
  ownerId: string
  subject: string
  version: number
  visible: boolean
}
export type SetVisibility = (
  change: VisibilityChange,
  ownerVersion: number | null,
) => Promise<boolean>
