import { ownershipInScope } from '../../../../contexts/governance/adapters/outbound/persistence/organization/firestore/organization-ownership.server.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import type { SponsorCommand } from '../../../../contexts/engagement/contracts/social-sponsors-input.schema.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreSponsorPages } from '../../../../contexts/engagement/adapters/outbound/persistence/social/firestore/social-sponsors.server.ts'
import { manageSponsors } from '../../../../contexts/engagement/contracts/social-application.api.ts'

export function sponsorsForActor(
  { subject }: Principal,
  command: SponsorCommand,
  db = adminFirestore(),
) {
  return manageSponsors(
    subject,
    command,
    firestoreSponsorPages(db, (scope, id) => ownershipInScope(scope).read(id)),
  )
}
