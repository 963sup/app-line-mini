import type { Principal } from '../../../../core/identity/principal.ts'
import type { SponsorCommand } from '../../../../contexts/governance/iam/contracts/operations/sponsors/sponsors.input.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreSponsorPages } from '../../../../infrastructure/persistence/iam/firestore/sponsors.server.ts'
import { manageSponsors } from '../../../../contexts/governance/iam/contracts/application.ts'

export function sponsorsForActor(
  { subject }: Principal,
  command: SponsorCommand,
  db = adminFirestore(),
) {
  return manageSponsors(subject, command, firestoreSponsorPages(db))
}
