import type { Principal } from '../../../../core/identity/principal.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import { listGlobalResources } from './directory-page.server.ts'
import type { ResourcePageInput } from '../../../../contexts/iam/contracts/application.ts'
import { readAccountMemberships } from '../collaboration.server.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import {
  readCollaborativeRepositoryPage,
  readDirectRepositoryList,
  readRepositoryContentPage,
  readRepositorySummaryPage,
} from '../../repository/collaboration.server.ts'

export async function listGlobalResourcesForActor(actor: Principal, input: ResourcePageInput) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return listGlobalResources(input, {
    memberships: readAccountMemberships,
    projects: readProjectList,
    repositories: readRepositorySummaryPage,
    directlyGrantedRepositories: readDirectRepositoryList,
    content: readRepositoryContentPage,
    onUnavailable: (error) => console.error('Directory source read failed', error),
  })
}

/** Discovery only. Every operation still resolves its own scope at execution. */
export function listCollaborativeRepositoriesForActor(actor: Principal, cursor?: string) {
  return listGlobalResources(
    { subject: actor.subject, kind: 'repository', cursor },
    {
      memberships: readAccountMemberships,
      projects: readProjectList,
      repositories: readCollaborativeRepositoryPage,
      directlyGrantedRepositories: readDirectRepositoryList,
      content: readRepositoryContentPage,
      onUnavailable: (error) => console.error('Collaboration directory unavailable', error),
    },
  )
}
