import { listMyAccountsForActor } from '../directory/account-list-my-accounts.server.ts'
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

export async function listGlobalResourcesForActor(actor: Principal, input: ResourcePageInput) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  return listDirectoryPage(input, {
    enterpriseOrganizations: async (subject, id) => {
      const result = await listMyAccountsForActor({ subject }, {})
      return result.status === 'ok'
        ? result.accounts
            .filter((row) => row.kind === 'Organization' && row.enterpriseId === id)
            .map((row) => row.id)
        : []
    },
    memberships: readAccountMemberships,
    directlyGrantedRepositories: readDirectRepositoryList,
    onUnavailable: (error) => console.error('Directory source read failed', error),
    scan: {
      projects: (window) => scanProjects(input.subject, window, { projects: readProjectList }),
      repository: (kind, window) =>
        scanRepositoryResources({ ...input, kind }, window, {
          repositories: readRepositorySummaryPage,
          content: readRepositoryContentPage,
        }),
    },
  })
}
