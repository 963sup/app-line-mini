import { permitsOwnerAction } from '../../governance/contracts/organization-public.api.ts'
import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import { changeSavedSponsors } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { SponsorProfile } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { OwnershipFacts } from '../../governance/contracts/organization-public.api.ts'
import type { SponsorPages } from '../ports/outbound/social-sponsor-pages.out-port.ts'

type Authority = (subject: string, facts: OwnershipFacts) => boolean
type PageTarget = { subject: string; organizationId?: string }
type BookmarkTarget = { subject: string; accountId: string }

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
  const canPublish = (facts: OwnershipFacts) => permitsOwnerAction(subject, facts, restrict)
  switch (command.action) {
    case 'list':
      return pages.list(subject, canPublish)
    case 'listBookmarks':
      return pages.listBookmarks(subject)
    case 'publish':
    case 'unpublish':
      if (!matchesRequiredSubject(subject, command.subject)) return { status: 'forbidden' } as const
      // The adapter checks current ownership in the publication transaction.
      return pages.publish(
        subject,
        command.organizationId,
        command.action === 'publish'
          ? { url: command.url, description: command.description }
          : null,
        canPublish,
      )
    case 'bookmark':
    case 'removeBookmark': {
      if (!matchesRequiredSubject(subject, command.subject)) return { status: 'forbidden' } as const
      const saved = command.action === 'bookmark'
      return pages.save(subject, command.accountId, saved, (ids, published) =>
        changeSavedSponsors(ids, command.accountId, saved, published),
      )
    }
  }
}
