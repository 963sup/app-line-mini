/**
 * A Team is an entity of one Enterprise or Organization governance root.
 * Its incarnation distinguishes recreated teams for existing grants.
 */
export type Team = {
  id: string
  name: string
  visible?: boolean
  ownerAccountId: string
  parentTeamId?: string
  members: Array<string>
  incarnation?: string
}
