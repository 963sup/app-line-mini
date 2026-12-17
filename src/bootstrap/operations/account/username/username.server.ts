import type { Principal } from '../../../../core/identity/principal.ts'
import {
  changeUsername,
  readUsername,
  resolveUsername,
} from '../../../../contexts/account/contracts/application.ts'
import type {
  UsernameChange,
  UsernameTarget,
} from '../../../../contexts/account/contracts/application.ts'
import { usernameTarget } from '../../../../contexts/account/contracts/index.ts'
import {
  adminFirestore,
  firestoreUnitOfWork,
  readFirestoreSnapshot,
} from '../../../../infrastructure/index.server.ts'
import { firestoreUsernames } from '../../../../infrastructure/persistence/account/firestore/username.server.ts'
import {
  canReadPublicProfile,
  isAccountMember,
  mayManageOwners,
} from '../../iam/account-access.server.ts'

/** Internal authenticated Account entry. Resolve after commit, including an exact retry. */
export async function changeUsernameForActor(
  { subject }: Principal,
  input: UsernameChange,
  db = adminFirestore(),
) {
  const target = usernameTarget(input.target)
  if (!target) return { status: 'invalid' } as const
  return firestoreUnitOfWork(db).run((scope) =>
    changeUsername(subject, { ...input, target }, firestoreUsernames(scope), mayManageOwners),
  )
}

/** Read the managed account or resolve a single alias in one consistent snapshot. */
export async function readUsernameForActor(
  { subject }: Principal,
  lookup: UsernameTarget | string,
  db = adminFirestore(),
) {
  const target = typeof lookup === 'string' ? lookup : usernameTarget(lookup)
  if (!target) return { status: 'not-found' } as const
  return readFirestoreSnapshot(db, (scope) =>
    readUsername(subject, target, firestoreUsernames(scope), mayManageOwners),
  )
}

/** The settings entry accepts only a stable target and the current session's subject. */
export function readManagedUsername(
  actor: Principal,
  input: { subject: string; target: UsernameTarget },
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
  return readUsernameForActor(actor, input.target)
}

/** Resolve only authenticated profile and organization links in one read-only snapshot. */
export function resolveUsernameForActor(
  actor: Principal,
  input: { subject: string; username: string },
  db = adminFirestore(),
) {
  if (actor.subject !== input.subject) return { status: 'forbidden' } as const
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
