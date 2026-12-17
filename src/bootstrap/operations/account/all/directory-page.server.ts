import { listDirectoryPage } from '../../../../contexts/account/contracts/application.ts'
import type { ResourcePageInput } from '../../../../contexts/account/contracts/application.ts'
import { scanRepositoryResources } from '../../../../contexts/repository/contracts/application.ts'
import { scanProjects } from '../../../../contexts/project/contracts/application.ts'

type Sources = Omit<Parameters<typeof listDirectoryPage>[1], 'scan'> &
  Parameters<typeof scanRepositoryResources>[2] &
  Parameters<typeof scanProjects>[2]

export function listGlobalResources(input: ResourcePageInput, sources: Sources) {
  const { kind } = input
  return listDirectoryPage(input, {
    ...sources,
    scan: (window) =>
      kind === 'project'
        ? scanProjects(input.subject, window, sources)
        : scanRepositoryResources({ ...input, kind }, window, sources),
  })
}
