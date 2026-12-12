/** Points use cases exposed to the trusted composition root. */
export {
  createPointsProgram,
  changePoints,
  changePointsAuthorization,
} from '../application/commands/ledger/manage-points.ts'
export { readPoints } from '../application/queries/ledger/read-points.ts'
export { isActiveAuthorization } from '../domain/authorization/points-authorization.ts'
