/**
 * A Team is an entity of one Enterprise or Organization governance root.
 * Its incarnation distinguishes recreated teams for existing grants.
 */
export type Team = Readonly<{
  id: string
  name: string
  description?: string
  maintainers?: ReadonlyArray<string>
  visible?: boolean
  ownerAccountId: string
  parentTeamId?: string
  members: ReadonlyArray<string>
  pendingParent?: Readonly<{ parent: string; by: string; fromChild: boolean; version: number }>
  notifications?: boolean
  defaultRepositoryRole?: 'read' | 'write' | 'admin'
  createdAt?: number
  updatedAt?: number
  incarnation: string
}>
