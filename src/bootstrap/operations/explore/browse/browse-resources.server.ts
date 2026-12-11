import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { browseResources } from '../../../../contexts/explore/contracts/application.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import { readRepositoryList } from '../../repository/collaboration.server.ts'

export function browseResourcesForActor(
  actor: Principal,
  { subject, ownerId }: { subject: string; ownerId: string },
) {
  if (!matchesRequiredSubject(actor.subject, subject)) return { status: 'forbidden' } as const
  return browseResources(subject, ownerId, {
    projects: readProjectList,
    repositories: readRepositoryList,
  })
}
