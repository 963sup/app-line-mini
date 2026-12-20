import { listDirectoryPage } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import type { ResourcePageInput } from '../../../../contexts/governance/contracts/iam-application.api.ts'
import { scanRepositoryResources } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import { scanProjects } from '../../../../contexts/collaboration/contracts/project-application.api.ts'

type Sources = Omit<Parameters<typeof listDirectoryPage>[1], 'scan'> &
  Parameters<typeof scanRepositoryResources>[2] &
  Parameters<typeof scanProjects>[2]

export function listGlobalResources(input: ResourcePageInput, sources: Sources) {
  return listDirectoryPage(input, {
    ...sources,
    scan: {
      projects: (window) => scanProjects(input.subject, window, sources),
      repository: (kind, window) => scanRepositoryResources({ ...input, kind }, window, sources),
    },
  })
}
