import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import {
  claimUsername,
  lookupManagedUsername,
  resolveUsername,
} from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type {
  UsernameChange,
  UsernameTarget,
} from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { firestoreUsernames } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-username.server.ts'

/** Internal authenticated Account entry. Resolve after commit, including an exact retry. */
export async function changeUsernameForActor(
  { subject }: Principal,
  input: UsernameChange,
  db = adminFirestore(),
) {
  return claimUsername(subject, input, firestoreUnitOfWork(db), firestoreUsernames)
}

/** The settings entry accepts only a stable target and the current session's subject. */
export function readManagedUsername(
  actor: Principal,
  input: { subject: string; target: UsernameTarget },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return lookupManagedUsername(
    actor.subject,
    input.target,
    (work) => readFirestoreSnapshot(adminFirestore(), work),
    firestoreUsernames,
  )
}

/** Resolve only authenticated profile and organization links in one read-only snapshot. */
export function resolveUsernameForActor(
  actor: Principal,
  input: { subject: string; username: string },
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readFirestoreSnapshot(db, (scope) =>
    resolveUsername(actor.subject, input.username, firestoreUsernames(scope)),
  )
}
