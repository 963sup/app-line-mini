import { browseResources } from '../../../../contexts/explore/contracts/application.ts'
import { readProjectList } from '../../project/collaboration.server.ts'
import { readRepositoryList } from '../../repository/collaboration.server.ts'

export function browseResourcesForActor(
  actor: { subject: string },
  { subject, ownerId }: { subject: string; ownerId: string },
) {
  if (actor.subject !== subject) return { status: 'forbidden' } as const
  return browseResources(subject, ownerId, {
    projects: readProjectList,
    repositories: readRepositoryList,
  })
}
