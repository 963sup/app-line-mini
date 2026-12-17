import { matchesRequiredSubject } from '../../../../../core/authorization/expected-subject.ts'
import { changeSavedSponsors } from '../../../domain/sponsors/sponsor-page.ts'
import type { SponsorProfile } from '../../../domain/sponsors/sponsor-page.ts'
import type { OwnershipFacts } from '../../../../relationship/contracts/index.ts'
import type { SponsorPages } from '../../ports/out/sponsors/sponsor-pages.ts'

type Authority = (subject: string, facts: OwnershipFacts) => boolean
type PageTarget = { subject: string; organizationId?: string }
type BookmarkTarget = { subject: string; accountId: string }

export function listSponsorPages(subject: string, pages: SponsorPages, mayManage: Authority) {
  return pages.list(subject, (facts) => mayManage(subject, facts))
}

export function listSponsorBookmarks(subject: string, pages: SponsorPages) {
  return pages.listBookmarks(subject)
}

/** The adapter checks current organization ownership in the publication transaction. */
function changePublication(
  subject: string,
  target: PageTarget,
  profile: SponsorProfile | null,
  pages: SponsorPages,
  mayManage: Authority,
) {
  if (!matchesRequiredSubject(subject, target.subject)) return { status: 'forbidden' } as const
  return pages.publish(subject, target.organizationId, profile, (facts) =>
    mayManage(subject, facts),
  )
}

export function publishSponsorPage(
  subject: string,
  target: PageTarget & SponsorProfile,
  pages: SponsorPages,
  mayManage: Authority,
) {
  return changePublication(
    subject,
    target,
    { url: target.url, description: target.description },
    pages,
    mayManage,
  )
}

export function unpublishSponsorPage(
  subject: string,
  target: PageTarget,
  pages: SponsorPages,
  mayManage: Authority,
) {
  return changePublication(subject, target, null, pages, mayManage)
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

export function bookmarkSponsorPage(subject: string, target: BookmarkTarget, pages: SponsorPages) {
  return changeBookmark(subject, target, pages, true)
}

export function removeSponsorBookmark(
  subject: string,
  target: BookmarkTarget,
  pages: SponsorPages,
) {
  return changeBookmark(subject, target, pages, false)
}
