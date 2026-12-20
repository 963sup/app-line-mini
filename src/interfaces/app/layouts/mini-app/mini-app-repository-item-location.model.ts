import type { RepositoryItemLocation } from '../../../../contexts/collaboration/contracts/repository-client.api'

export type ItemSection = 'issues' | 'discussions' | 'pulls'

/** Only expose the current names, collection and local number in a public link or mask. */
export function publicItemLocation(
  username: string,
  slug: string,
  section: ItemSection,
  number: number,
) {
  return {
    to: '/$username/$slug/$section/$number',
    params: {
      username,
      slug,
      section: section === 'pulls' ? 'pull' : section,
      number: String(number),
    },
    search: { workspace: undefined, team: undefined },
    hash: '',
  } as const
}

/** Resolve to the same ID route for direct visits and unnamed links. Pulls open in the list. */
export function itemLocation(
  section: ItemSection,
  { ownerId, repositoryId, number }: RepositoryItemLocation,
) {
  switch (section) {
    case 'issues':
      return {
        to: '/repositories/$ownerId/$repositoryId/issues/$issueNumber',
        params: { ownerId, repositoryId, issueNumber: String(number) },
      } as const
    case 'discussions':
      return {
        to: '/repositories/$ownerId/$repositoryId/discussions/$discussionNumber',
        params: { ownerId, repositoryId, discussionNumber: String(number) },
      } as const
    case 'pulls':
      return {
        to: '/repositories/$ownerId/$repositoryId/pulls',
        params: { ownerId, repositoryId },
        search: { pull: number },
        hash: 'pull-' + number,
      } as const
  }
}
