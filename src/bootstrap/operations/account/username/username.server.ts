import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import {
  claimUsername,
  lookupManagedUsername,
  resolveUsername,
} from '../../../../contexts/iam/contracts/application.ts'
import type {
  UsernameChange,
  UsernameTarget,
} from '../../../../contexts/iam/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import {
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/iam/firestore/username.server.ts'
import { canReadPublicProfile, isAccountMember } from '../../iam/account-access.server.ts'

/** Internal authenticated Account entry. Resolve after commit, including an exact retry. */
export async function changeUsernameForActor(
  { subject }: Principal,
  input: UsernameChange,
  db = adminFirestore(),
) {
  return claimUsername(subject, input, firestoreUnitOfWork(db), firestoreUsernames)
}

/** Read the managed account or resolve a single alias in one consistent snapshot. */
export async function readUsernameForActor(
  { subject }: Principal,
  lookup: UsernameTarget | string,
  db = adminFirestore(),
) {
  return lookupManagedUsername(
    subject,
    lookup,
    (work) => readFirestoreSnapshot(db, work),
    firestoreUsernames,
  )
}

/** The settings entry accepts only a stable target and the current session's subject. */
export function readManagedUsername(
  actor: Principal,
  input: { subject: string; target: UsernameTarget },
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readUsernameForActor(actor, input.target)
}

/** Resolve only authenticated profile and organization links in one read-only snapshot. */
export function resolveUsernameForActor(
  actor: Principal,
  input: { subject: string; username: string },
  db = adminFirestore(),
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return readFirestoreSnapshot(db, (scope) =>
    resolveUsername(
      actor.subject,
      input.username,
      firestoreUsernames(scope),
      canReadPublicProfile,
      isAccountMember,
    ),
  )
}
