/** Direct-owner intent. Existing accounts carry the version the actor inspected. */
export type OwnerCommand =
  | { action: 'create'; accountId: string; name?: string; organizationId?: string }
  | { action: 'visibility'; accountId: string; expectedVersion: number; visible: boolean }
  | { action: 'rename'; accountId: string; expectedVersion: number; name: string }
  | { action: 'delete'; accountId: string; expectedVersion: number }
  | {
      action: 'grant' | 'remove' | 'transfer'
      accountId: string
      expectedVersion: number
      userId: string
    }

export type OwnershipRequest = OwnerCommand | { action: 'inspect'; accountId: string }
