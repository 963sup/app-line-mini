import type { Principal } from '../../../../core/identity/principal.ts'
import type { SponsorCommand } from '../../../../contexts/iam/contracts/operations/sponsors/sponsors.input.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreSponsorPages } from '../../../../infrastructure/persistence/iam/firestore/sponsors.server.ts'
import { manageSponsors } from '../../../../contexts/iam/contracts/application.ts'
import { mayManageOwners } from '../../iam/account-access.server.ts'

export function sponsorsForActor(
  { subject }: Principal,
  command: SponsorCommand,
  db = adminFirestore(),
) {
  return manageSponsors(subject, command, firestoreSponsorPages(db), mayManageOwners)
}
