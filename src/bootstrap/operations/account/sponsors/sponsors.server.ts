import type { Principal } from '../../../../core/identity/principal.ts'
import type { SponsorCommand } from '../../../../contexts/engagement/contracts/social-sponsors-input.schema.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreSponsorPages } from '../../../../infrastructure/persistence/social/firestore/sponsors.server.ts'
import { manageSponsors } from '../../../../contexts/engagement/contracts/social-application.api.ts'

export function sponsorsForActor(
  { subject }: Principal,
  command: SponsorCommand,
  db = adminFirestore(),
) {
  return manageSponsors(subject, command, firestoreSponsorPages(db))
}
