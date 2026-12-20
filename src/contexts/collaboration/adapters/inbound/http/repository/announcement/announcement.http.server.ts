/** @publicHttpRoute /api/content/announcements */
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  markAnnouncementRead,
  performAnnouncement,
  performAnnouncementFeed,
  performAnnouncementInbox,
  performAnnouncementList,
} from '../../../../../../../bootstrap/operations/content/content-public.server.ts'
import { announcementContract } from '../../../../../contracts/repository-announcement-announcement.contract.ts'
import { contractJsonEndpoint } from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import {
  matchesExpectedSubject,
  matchesRequiredSubject,
} from '../../../../../../../core/authorization/authorization-expected-subject.core.ts'

export function POST({ request }: { request: Request }) {
  return contractJsonEndpoint(
    request,
    announcementContract,
    (input) =>
      withPrincipal(request, input, (actor, command) => {
        if (command.action === 'list') return performAnnouncementList(actor, command)
        if ('subject' in command && !matchesExpectedSubject(actor.subject, command.subject))
          return { status: 'forbidden' } as const
        if (command.action === 'inbox' || command.action === 'markRead') {
          if (!matchesRequiredSubject(actor.subject, command.expectedSubject))
            return { status: 'forbidden' } as const
          return command.action === 'inbox'
            ? performAnnouncementInbox(actor)
            : markAnnouncementRead(actor, command)
        }
        return command.action === 'feed'
          ? performAnnouncementFeed(actor, command.references)
          : performAnnouncement(actor, command)
      }),
    { limit: 422 },
  )
}
