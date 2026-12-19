import { listDirectoryPage } from '../../../../contexts/governance/iam/contracts/application.ts'
import type { ResourcePageInput } from '../../../../contexts/governance/iam/contracts/application.ts'
import { scanRepositoryResources } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import { scanProjects } from '../../../../contexts/collaboration/project/contracts/application.ts'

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
