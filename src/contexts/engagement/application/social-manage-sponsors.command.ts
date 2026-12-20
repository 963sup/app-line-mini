import { permitsOwnerAction } from '../../governance/contracts/organization-public.api.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { changeSavedSponsors } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { SponsorProfile } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { OwnershipFacts } from '../../governance/contracts/organization-public.api.ts'
import type { SponsorPages } from '../ports/outbound/social-sponsor-pages.out-port.ts'

type Authority = (subject: string, facts: OwnershipFacts) => boolean
type PageTarget = { subject: string; organizationId?: string }
type BookmarkTarget = { subject: string; accountId: string }

export function listSponsorPages(subject: string, pages: SponsorPages, mayManage?: Authority) {
  return pages.list(subject, (facts) => permitsOwnerAction(subject, facts, mayManage))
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
  mayManage?: Authority,
) {
  if (!matchesRequiredSubject(subject, target.subject)) return { status: 'forbidden' } as const
  return pages.publish(subject, target.organizationId, profile, (facts) =>
    permitsOwnerAction(subject, facts, mayManage),
  )
}

export function publishSponsorPage(
  subject: string,
  target: PageTarget & SponsorProfile,
  pages: SponsorPages,
  mayManage?: Authority,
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
  mayManage?: Authority,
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
      return listSponsorPages(subject, pages, restrict)
    case 'listBookmarks':
      return listSponsorBookmarks(subject, pages)
    case 'publish':
      return publishSponsorPage(subject, command, pages, restrict)
    case 'unpublish':
      return unpublishSponsorPage(subject, command, pages, restrict)
    case 'bookmark':
      return bookmarkSponsorPage(subject, command, pages)
    case 'removeBookmark':
      return removeSponsorBookmark(subject, command, pages)
  }
}
