import { matchesRequiredSubject } from '../../../../../core/authorization/expected-subject.ts'
import { changeSavedSponsors, type SponsorProfile } from '../../../domain/sponsors/sponsor-page.ts'
import type { OwnershipFacts } from '../../../domain/ownership/ownership.ts'
import type { SponsorPages } from '../../ports/out/sponsors/sponsor-pages.ts'

type Command =
  | { action: 'list' }
  | { action: 'save'; subject: string; accountId: string; saved: boolean }
  | ({ action: 'publish'; subject: string; organizationId?: string } & SponsorProfile)
  | { action: 'unpublish'; subject: string; organizationId?: string }

/** Personal pages belong to the actor. Organization pages require current owner eligibility. */
export async function manageSponsors(
  subject: string,
  input: Command,
  pages: SponsorPages,
  mayManageOwners: (subject: string, facts: OwnershipFacts) => boolean,
): Promise<Awaited<ReturnType<SponsorPages[keyof SponsorPages]>>> {
  const canPublish = (facts: OwnershipFacts) => mayManageOwners(subject, facts)
  if (input.action === 'list') return pages.list(subject, canPublish)
  if (!matchesRequiredSubject(subject, input.subject)) return { status: 'forbidden' } as const
  if (input.action === 'save')
    return pages.save(subject, input.accountId, input.saved, (ids, published) =>
      changeSavedSponsors(ids, input.accountId, input.saved, published),
    )
  return pages.publish(
    subject,
    input.organizationId,
    input.action === 'publish' ? { url: input.url, description: input.description } : null,
    canPublish,
  )
}
