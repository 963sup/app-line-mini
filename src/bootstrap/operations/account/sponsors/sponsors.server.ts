import type { Principal } from '../../../../core/identity/principal.ts'
import type { SponsorCommand } from '../../../../contexts/account/contracts/operations/sponsors/sponsors.input.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { firestoreSponsorPages } from '../../../../infrastructure/persistence/account/firestore/sponsors.server.ts'
import {
  bookmarkSponsorPage,
  listSponsorBookmarks,
  listSponsorPages,
  publishSponsorPage,
  removeSponsorBookmark,
  unpublishSponsorPage,
} from '../../../../contexts/account/contracts/application.ts'
import { mayManageOwners } from '../../iam/account-access.server.ts'

export function sponsorsForActor(
  { subject }: Principal,
  command: SponsorCommand,
  db = adminFirestore(),
) {
  const pages = firestoreSponsorPages(db)
  switch (command.action) {
    case 'list':
      return listSponsorPages(subject, pages, mayManageOwners)
    case 'listBookmarks':
      return listSponsorBookmarks(subject, pages)
    case 'publish':
      return publishSponsorPage(subject, command, pages, mayManageOwners)
    case 'unpublish':
      return unpublishSponsorPage(subject, command, pages, mayManageOwners)
    case 'bookmark':
      return bookmarkSponsorPage(subject, command, pages)
    case 'removeBookmark':
      return removeSponsorBookmark(subject, command, pages)
  }
}
