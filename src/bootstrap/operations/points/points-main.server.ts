import type { Principal } from '../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { PointsInput } from '../../../contexts/operations/contracts/resource-points-points.contract.ts'
import { operatePoints } from '../../../contexts/operations/contracts/resource-application.api.ts'
import { pointsDependencies } from '../../dependencies/resource/resource-financial.server.ts'

/** Bind a trusted actor and stable invocation time; all ledger policy and execution live behind ports. */
export async function pointsForActor({ subject }: Principal, input: PointsInput) {
  if (!matchesRequiredSubject(subject, input.expectedSubject))
    return { status: 'forbidden' } as const
  return operatePoints(subject, input, pointsDependencies(), Date.now())
}
