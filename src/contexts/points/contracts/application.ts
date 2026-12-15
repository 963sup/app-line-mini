/** Points use cases exposed to the trusted composition root. */
export {
  createPointsProgram,
  changePointsAuthorization,
} from '../application/commands/ledger/manage-points.ts'
export { readPoints } from '../application/queries/ledger/read-points.ts'
export { isActiveAuthorization } from '../domain/authorization/points-authorization.ts'
export {
  operatePoints,
  executeFinancialPoints,
  readFinancialPointsReceipt,
  type PointsOperation,
} from '../application/commands/ledger/operate-points.ts'
export type { PointsDependencies } from '../application/ports/out/ledger/points-dependencies.ts'
