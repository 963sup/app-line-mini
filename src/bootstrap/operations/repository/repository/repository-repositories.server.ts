import { listAddressesForActor } from '../../account/addresses/account-list-addresses.server.ts'
import { addressBatchLimit } from '../../../../contexts/governance/contracts/organization-client.api.ts'
import { listMyAccountsForActor } from '../../account/directory/account-list-my-accounts.server.ts'
import type { deleteRepositoryContract } from '../../../../contexts/collaboration/contracts/repository-delete-repository.contract.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import {
  readResourceOwnerAccess,
  resolveResourceWriteOwner,
} from '../../iam/iam-resource-owner-access.server.ts'
import {
  authorizeRepositoryTransfer,
  createRepositoryForActor,
  listRepositories,
  manageRepository,
  readPublicRepositorySummary as readSummary,
  repositoryCreationOwner,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-public.api.ts'
import type { manageRepositoryContract } from '../../../../contexts/collaboration/contracts/repository-manage-repository.contract.ts'
import type {
  Locator,
  TransferIntent,
} from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { commitOwnerVisibility } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { VisibilityChange } from '../../../../contexts/collaboration/contracts/repository-public.api.ts'
import type * as v from 'valibot'

/** Bind the owner check and allocate one identity and timestamp per intent. */
export async function createRepository(
  { subject }: Principal,
  {
    ownerId,
    name,
    requestId,
    description,
    features,
    isTemplate,
    homepage,
  }: {
    ownerId: string
    name: string
    description?: string
    isTemplate?: boolean
    features?: Parameters<typeof createRepositoryForActor>[1]['features']
    homepage?: string
    requestId?: string
  },
  creationLogin?: string,
) {
  return createRepositoryForActor(
    subject,
    { ownerId, name, requestId, description, homepage, features, isTemplate },
    {
      owner: repositoryCreationOwner.bind(undefined, resolveResourceWriteOwner),
      create: (creation, actor, version, intent) =>
        firestoreRepositories(adminFirestore()).create(
          creation,
          actor,
          version,
          intent,
          creationLogin,
        ),
    },
    { id: crypto.randomUUID(), at: Date.now() },
  )
}

/** The RPC expected subject is a session check, not a source of authority. */
export async function listRepositoriesForActor(
  actor: Principal,
  input: {
    ownerId: string
    subject?: string
    teamId?: string
    repositoryId?: string
    outside?: boolean
    organizationMap?: boolean
    sort?: string
    type?: string
  },
) {
  if (input.outside) {
    if (
      actor.subject !== input.subject ||
      actor.subject !== input.ownerId ||
      input.teamId ||
      input.repositoryId ||
      input.organizationMap ||
      (input.type && input.type !== 'all')
    )
      return { status: 'forbidden' } as const
    const rows = await firestoreRepositories(adminFirestore()).listOutsideRepositories(
      actor.subject,
    )
    const repositories = rows.map(({ id, name, ownerId, role }) => ({
      id,
      name,
      outsideOwnerId: ownerId,
      collaborationRole: role,
      summaryOnly: undefined,
      directoryOwnerId: ownerId,
    }))
    return {
      status: 'ok',
      canCreate: false,
      repositories,
      memberLogins: new Map<string, string>(),
    } as const
  }
  let memberOwners: Array<string> | undefined
  if (input.sort !== undefined && input.type === 'member' && !isOrganizationId(input.ownerId)) {
    if (input.ownerId !== actor.subject) return { status: 'forbidden' as const }
    const accounts = await listMyAccountsForActor(actor, {})
    if (accounts.status !== 'ok') return { status: 'forbidden' as const }
    memberOwners = accounts.accounts.filter((x) => x.kind === 'Organization').map((x) => x.id)
  }
  const result = await listRepositories(actor.subject, input, {
    access: readResourceOwnerAccess,
    list: (owner, subject, team, id, organizationMap) =>
      firestoreRepositories(adminFirestore()).list(
        owner,
        subject,
        team,
        id,
        organizationMap,
        input.sort ? { sort: input.sort, type: input.type } : undefined,
        memberOwners,
      ),
  })
  if (result.status !== 'ok') return result
  const memberLogins = new Map<string, string>()
  if (memberOwners) {
    const rows = result.repositories
    for (let start = 0; start < rows.length; start += addressBatchLimit) {
      const batch = rows.slice(start, start + addressBatchLimit)
      const targets = batch.map((row) => ({
        kind: 'Repository' as const,
        id: row.id,
        ownerId: row.directoryOwnerId ?? '',
      }))
      const resolved = await listAddressesForActor(actor, { subject: actor.subject, targets })
      if (resolved.status !== 'ok') return { status: 'forbidden' as const }
      resolved.addresses.forEach((address, i) => {
        const row = batch[i]
        if (address?.slug === row.name && row.directoryOwnerId)
          memberLogins.set(row.id, address.username)
      })
    }
    // Only resolved and still readable memberships belong in the public REST directory.
    return { ...result, memberLogins, repositories: rows.filter((row) => memberLogins.has(row.id)) }
  }
  return { ...result, memberLogins }
}

type Management =
  | Exclude<
      v.InferOutput<typeof manageRepositoryContract.input>,
      { action: 'set-template' | 'set-default-branch' }
    >
  | v.InferOutput<typeof deleteRepositoryContract.input>

/** Supply owner resolution and the source store. */
export function manageRepositoryForActor({ subject }: Principal, command: Management) {
  if (command.action === 'publish')
    return setRepositoryVisibilityForActor(
      { subject },
      {
        subject,
        id: command.id,
        ownerId: command.organizationId ?? subject,
        visible: command.visible,
        version: command.visibilityVersion,
      },
    )
  return manageRepository(subject, command, {
    isOrganizationId,
    resolveOwner: resolveResourceWriteOwner,
    store: () => firestoreRepositories(adminFirestore()),
  })
}

export function readPublicRepositorySummary(input: Locator) {
  const store = firestoreRepositories(adminFirestore())
  return readSummary(input, ({ id }) => store.publicSummarySource(id))
}

export async function setRepositoryVisibilityForActor(actor: Principal, input: VisibilityChange) {
  return commitOwnerVisibility(
    actor.subject,
    input,
    resolveResourceWriteOwner,
    firestoreRepositories(adminFirestore()).setVisibility,
  )
}

export async function transferRepositoryForActor(actor: Principal, intent: TransferIntent) {
  return authorizeRepositoryTransfer(
    actor.subject,
    intent,
    resolveResourceWriteOwner,
    (request, source, destination) =>
      firestoreRepositories(adminFirestore()).transfer(request, source, destination),
  )
}
