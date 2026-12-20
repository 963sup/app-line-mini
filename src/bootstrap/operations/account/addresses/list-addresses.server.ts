import type { Principal } from '../../../../core/identity/principal.ts'
import { listAddresses } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import type { AddressTarget } from '../../../../contexts/governance/contracts/organization-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { readFirestoreSnapshot } from '../../../../infrastructure/integrations/firebase-admin/firestore/unit-of-work.server.ts'
import { firestoreAddresses } from '../../../../infrastructure/persistence/organization/firestore/addresses.server.ts'
import { repositoryReader } from '../../../../infrastructure/persistence/repository/firestore/repository.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { readAccountsOwnership } from '../collaboration.server.ts'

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
