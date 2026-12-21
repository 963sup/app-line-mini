import { permitsOwnerAction } from '../../governance/contracts/organization-public.api.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { changeSavedSponsors } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { SponsorProfile } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { OwnershipFacts } from '../../governance/contracts/organization-public.api.ts'
import type { SponsorPages } from '../ports/outbound/social-sponsor-pages.out-port.ts'

type Authority = (subject: string, facts: OwnershipFacts) => boolean
type PageTarget = { subject: string; organizationId?: string }
type BookmarkTarget = { subject: string; accountId: string }

/** The adapter checks current organization ownership in the publication transaction. */
function changePublication(
  subject: string,
  target: PageTarget,
  profile: SponsorProfile | null,
  pages: SponsorPages,
  mayManage?: Authority,
) {
  if (!matchesRequiredSubject(subject, target.subject)) return { status: 'forbidden' } as const
  return pages.publish(subject, target.organizationId, profile, (facts) =>
    permitsOwnerAction(subject, facts, mayManage),
  )
}

function changeBookmark(
  subject: string,
  target: BookmarkTarget,
  pages: SponsorPages,
  saved: boolean,
) {
  if (!matchesRequiredSubject(subject, target.subject)) return { status: 'forbidden' } as const
  return pages.save(subject, target.accountId, saved, (ids, published) =>
    changeSavedSponsors(ids, target.accountId, saved, published),
  )
}

type SponsorIntent =
  | { action: 'list' | 'listBookmarks' }
  | ({ action: 'bookmark' | 'removeBookmark' } & BookmarkTarget)
  | ({ action: 'publish' } & PageTarget & SponsorProfile)
  | ({ action: 'unpublish' } & PageTarget)

export function manageSponsors(
  subject: string,
  command: SponsorIntent,
  pages: SponsorPages,
  restrict?: Authority,
) {
  switch (command.action) {
    case 'list':
      return pages.list(subject, (facts) => permitsOwnerAction(subject, facts, restrict))
    case 'listBookmarks':
      return pages.listBookmarks(subject)
    case 'publish':
      return changePublication(
        subject,
        command,
        { url: command.url, description: command.description },
        pages,
        restrict,
      )
    case 'unpublish':
      return changePublication(subject, command, null, pages, restrict)
    case 'bookmark':
      return changeBookmark(subject, command, pages, true)
    case 'removeBookmark':
      return changeBookmark(subject, command, pages, false)
  }
}
