import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { browseResources } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { readPublicRepositorySummaryPage } from '../repository-collaboration.server.ts'

export function browseResourcesForActor(
  actor: Principal,
  { subject, after }: { subject: string; after?: string },
) {
  if (!matchesRequiredSubject(actor.subject, subject)) return { status: 'forbidden' } as const
  return browseResources(after, readPublicRepositorySummaryPage)
}
