import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import { listDirectoryPage } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import type { ResourcePageInput } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { scanRepositoryResources } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { scanProjects } from '../../../../contexts/collaboration/contracts/project-application.api.ts'
import { readAccountMemberships } from '../account-collaboration.server.ts'
import { readProjectList } from '../../project/project-collaboration.server.ts'
import {
  readDirectRepositoryList,
  readRepositoryContentPage,
  readRepositorySummaryPage,
} from '../../repository/repository-collaboration.server.ts'

type Sources = Omit<Parameters<typeof listDirectoryPage>[1], 'scan'> &
  Parameters<typeof scanRepositoryResources>[2] &
  Parameters<typeof scanProjects>[2]

function listGlobalResources(input: ResourcePageInput, sources: Sources) {
  return listDirectoryPage(input, {
    ...sources,
    scan: {
      projects: (window) => scanProjects(input.subject, window, sources),
      repository: (kind, window) => scanRepositoryResources({ ...input, kind }, window, sources),
    },
  })
}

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
