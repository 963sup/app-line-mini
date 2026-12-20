import type { Principal } from '../../account/account-principal.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  readResourceOwnerAccess,
  resolveResourceWriteOwner,
} from '../../iam/iam-resource-owner-access.server.ts'
import {
  createRepositoryForActor,
  listRepositories,
  repositoryCreationOwner,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'

/** Bind the owner check and allocate one identity and timestamp per intent. */
export async function createRepository(
  { subject }: Principal,
  { ownerId, name, requestId }: { ownerId: string; name: string; requestId?: string },
) {
  return createRepositoryForActor(
    subject,
    { ownerId, name, requestId },
    {
      owner: repositoryCreationOwner.bind(undefined, resolveResourceWriteOwner),
      create: (creation, actor, version, intent) =>
        firestoreRepositories(adminFirestore()).create(creation, actor, version, intent),
    },
    { id: crypto.randomUUID(), at: Date.now() },
  )
}

/** The RPC expected subject is a session check, not a source of authority. */
export function listRepositoriesForActor(
  actor: Principal,
  input: {
    ownerId: string
    subject?: string
    teamId?: string
    repositoryId?: string
    organizationMap?: boolean
  },
) {
  return listRepositories(actor.subject, input, {
    access: readResourceOwnerAccess,
    list: (owner, subject, team, id, organizationMap) =>
      firestoreRepositories(adminFirestore()).list(owner, subject, team, id, organizationMap),
  })
}
