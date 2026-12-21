import { matchesRequiredSubject } from '../../../core/authorization/authorization-expected-subject.core.ts'
import type { SponsorProfile } from '../domain/social-sponsors-sponsor-page.aggregate.ts'
import type { SponsorPages } from '../ports/outbound/social-sponsor-pages.out-port.ts'

type SponsorIntent =
  | { action: 'list' | 'listBookmarks' }
  | { action: 'bookmark' | 'removeBookmark'; subject: string; accountId: string }
  | ({ action: 'publish'; subject: string; organizationId?: string } & SponsorProfile)
  | { action: 'unpublish'; subject: string; organizationId?: string }

export function manageSponsors(subject: string, command: SponsorIntent, pages: SponsorPages) {
  switch (command.action) {
    case 'list':
      return pages.list(subject)
    case 'listBookmarks':
      return pages.listBookmarks(subject)
    case 'publish':
    case 'unpublish':
      if (!matchesRequiredSubject(subject, command.subject)) return { status: 'forbidden' } as const
      return pages.publish(
        subject,
        command.organizationId,
        command.action === 'publish'
          ? { url: command.url, description: command.description }
          : null,
      )
    case 'bookmark':
    case 'removeBookmark':
      if (!matchesRequiredSubject(subject, command.subject)) return { status: 'forbidden' } as const
      return pages.save(subject, command.accountId, command.action === 'bookmark')
  }
}
