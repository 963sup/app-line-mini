import { createStructuredResponse } from '../../../../infrastructure/integrations/openai/responses/responses.server.ts'
import { stepCandidateReader } from '../../../../adapters/out/recognition/work-steps/work-steps.server.ts'
import type * as v from 'valibot'
import type { Principal } from '../../../../core/identity/principal.ts'
import { suggestSteps } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { candidates } from '../../../../contexts/collaboration/repository/contracts/operations/version-control/suggest-steps.contract.ts'
import type { suggestStepsContract } from '../../../../contexts/collaboration/repository/contracts/operations/version-control/suggest-steps.contract.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/version-control.server.ts'

export function suggestStepsForActor(
  actor: Principal,
  input: v.InferOutput<typeof suggestStepsContract.input>,
) {
  const scope = { subject: actor.subject, ownerId: input.ownerId, repositoryId: input.repositoryId }
  return suggestSteps(
    actor.subject,
    input,
    firestoreVersionControl(adminFirestore(), scope),
    stepCandidateReader(createStructuredResponse, candidates),
  )
}
