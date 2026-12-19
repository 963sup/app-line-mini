import * as v from 'valibot'

export { parseActivity } from '../../../operations/workforce/contracts/index.ts'
export type {
  ActivityInput,
  ActivityLocation,
  ActivityResult,
  CheckInOutEvent,
  CheckInSession,
} from '../../../operations/workforce/contracts/index.ts'

/** Actor-only queries accept an empty object. An empty array also has no enumerable keys. */
export const ownActivityInput = v.pipe(
  v.unknown(),
  v.check((value) => !Array.isArray(value)),
  v.strictObject({}),
)
