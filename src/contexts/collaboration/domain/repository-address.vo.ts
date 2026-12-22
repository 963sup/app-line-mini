import { parseSlug, repositoryPathName } from '../../../core/resource/resource-location.core.ts'

/** A moved target cannot be reached under the former owner even if access survives. */
export function repositoryLocator(ownerId: string, repositoryId: string, currentOwner: string) {
  if (ownerId && repositoryId && ownerId === currentOwner)
    return Object.freeze({ ownerId, repositoryId })
}

/** A public account and repository form one case-insensitive namespace. */
export function parseRepositoryNamespace(account: string, name: string) {
  const owner = parseSlug(account),
    repo = repositoryPathName(name)
  if (owner && owner.length <= 39 && !owner.includes('_') && repo)
    return Object.freeze({ owner, repo })
}
export function repositoryPaths(owner: string, name: string) {
  const html_url = '/' + encodeURIComponent(owner) + '/' + encodeURIComponent(name)
  return { html_url, url: '/api/repos' + html_url }
}
