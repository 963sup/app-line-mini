import type { Principal } from '../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../core/authorization/expected-subject.ts'
import type { PointsInput } from '../../../contexts/points/contracts/operations/points/points.contract.ts'
import { operatePoints } from '../../../contexts/points/contracts/application.ts'
import type { PointsDependencies } from '../../../contexts/points/contracts/application.ts'
import { pointsDependencies } from '../../dependencies/points/points.server.ts'

/** Bind a trusted actor and stable invocation time; all ledger policy and execution live behind ports. */
export async function pointsForActor(
  { subject }: Principal,
  input: PointsInput,
  dependencies?: PointsDependencies,
) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return { status: 'forbidden' } as const
  return operatePoints(subject, input, dependencies ?? pointsDependencies(), Date.now())
}
