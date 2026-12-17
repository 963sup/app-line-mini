import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { firestoreUnitOfWork } from '../../../../infrastructure/index.server.ts'
import { workPreferenceStore } from '../../../../infrastructure/persistence/iam/firestore/work-preference.server.ts'
import { manageWorkPreference } from '../../../../contexts/iam/contracts/application.ts'
import type { WorkPreferenceInput } from '../../../../contexts/iam/contracts/operations/profile/work-preference.contract.ts'
import { readRepositorySummary } from '../../repository/collaboration.server.ts'

export function workPreferenceForActor(actor: Principal, input: WorkPreferenceInput) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return firestoreUnitOfWork().run((scope) =>
    manageWorkPreference(input, workPreferenceStore(scope, actor.subject), (id) =>
      readRepositorySummary(scope, id, actor.subject),
    ),
  )
}
