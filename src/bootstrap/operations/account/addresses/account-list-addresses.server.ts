import { addressBatchLimit } from '../../../../contexts/governance/contracts/organization-client.api.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { listAddresses } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { AddressTarget } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-unit-of-work.server.ts'
import { firestoreAddresses } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-addresses.server.ts'
import { repositoryReader } from '../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { readAccountsOwnership } from '../account-collaboration.server.ts'

export function listAddressesForActor(
  { subject }: Principal,
  input: { subject: string; targets: Array<AddressTarget> },
  db = adminFirestore(),
) {
  return listAddresses(
    subject,
    input,
    (work) => readFirestoreSnapshot(db, work),
    (scope) => ({
      store: firestoreAddresses(scope),
      readableMany: repositoryReader(scope, firestoreRepositories).readableMany,
      readAccounts: (ids) => readAccountsOwnership(scope, ids),
    }),
  )
}

/** Input is restricted to users on the authorized page. Preserve withheld or unassigned slots. */
export async function publicUsernamesForActor(actor: Principal, ids: ReadonlyArray<string>) {
  const targets = [...new Set(ids)].map((id) => ({ kind: 'User' as const, id }))
  const names = new Map<string, string>()
  for (let offset = 0; offset < targets.length; offset += addressBatchLimit) {
    const result = await listAddressesForActor(actor, {
      subject: actor.subject,
      targets: targets.slice(offset, offset + addressBatchLimit),
    })
    if (result.status === 'ok')
      result.addresses.forEach((address, i) => {
        if (address) names.set(targets[offset + i].id, address.username)
      })
  }
  return names
}
