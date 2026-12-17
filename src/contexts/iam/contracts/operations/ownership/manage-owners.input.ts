import type { OwnerCommand } from '../../../application/ports/in/ownership/manage-owners.ts'

export type OwnershipRequest = OwnerCommand | { action: 'inspect'; accountId: string }
