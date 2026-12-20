import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { browseResources } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { readPublicRepositorySummaryPage } from '../collaboration.server.ts'

export function browseResourcesForActor(
  actor: Principal,
  { subject, after }: { subject: string; after?: string },
) {
  if (!matchesRequiredSubject(actor.subject, subject)) return { status: 'forbidden' } as const
  return browseResources(after, readPublicRepositorySummaryPage)
}
