import { createStructuredResponse } from '../../../../infrastructure/integrations/openai/responses/openai-responses.server.ts'
import { stepCandidateReader } from '../../../../contexts/engagement/adapters/outbound/recognition/work-steps/recognition-work-steps.server.ts'
import type * as v from 'valibot'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { suggestSteps } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { candidates } from '../../../../contexts/collaboration/contracts/repository-version-control-suggest-steps.contract.ts'
import type { suggestStepsContract } from '../../../../contexts/collaboration/contracts/repository-version-control-suggest-steps.contract.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/repository-version-control.server.ts'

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
