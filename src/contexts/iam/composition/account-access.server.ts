/** @publicServerContract */
import type { CanReadAccount } from '../contracts/index.ts'
import { canReadAccount } from '../domain/can-read-account.ts'

export const authorizeAccountRead: CanReadAccount = canReadAccount
export { canEnterAccount } from '../domain/can-enter-account.ts'
export { mayManageOwners } from '../domain/effective-owner.ts'
export { canEnterTeam } from '../domain/can-enter-team.ts'
export { canReadPublicProfile } from '../domain/can-read-account.ts'
