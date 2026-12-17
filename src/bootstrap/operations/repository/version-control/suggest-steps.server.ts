import * as v from 'valibot'
import type { Principal } from '../../../../core/identity/principal.ts'
import { suggestSteps } from '../../../../contexts/repository/contracts/application.ts'
import { candidates } from '../../../../contexts/repository/contracts/operations/version-control/suggest-steps.contract.ts'
import type { contract } from '../../../../contexts/repository/contracts/operations/version-control/suggest-steps.contract.ts'
import { adminFirestore } from '../../../../infrastructure/index.server.ts'
import { recognizeSteps } from '../../../../infrastructure/integrations/openai/recognition/work-steps.server.ts'
import { firestoreVersionControl } from '../../../dependencies/repository/firestore/version-control.server.ts'

export function suggestStepsForActor(
  actor: Principal,
  input: v.InferOutput<typeof contract.input>,
) {
  const scope = { subject: actor.subject, ownerId: input.ownerId, repositoryId: input.repositoryId }
  return suggestSteps(
    actor.subject,
    input,
    firestoreVersionControl(adminFirestore(), scope),
    async (text) => {
      const parsed = v.safeParse(
        candidates,
        await recognizeSteps(text, candidates.entries.kind.options),
      )
      return parsed.success ? parsed.output : undefined
    },
  )
}
