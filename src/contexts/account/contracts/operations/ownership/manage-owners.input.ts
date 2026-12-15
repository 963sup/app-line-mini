import type { OwnerCommand } from '../../../application/commands/ownership/manage-owners.ts'

export type OwnershipRequest = OwnerCommand | { action: 'inspect'; accountId: string }
