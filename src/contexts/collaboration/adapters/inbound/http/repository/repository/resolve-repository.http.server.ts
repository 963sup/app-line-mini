import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { slugsForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { privateJson } from '../../../../../../../infrastructure/http/response/http-private-json.server.ts'
import { repositoryPathName } from '../../../../../../../core/resource/resource-location.core.ts'

export type RepositoryRoute = { owner: string; repo: string }

/** Resolve public names before operation validation. Stable internal locators are explicit,
 * never inferred from a failed name lookup. Each operation rechecks access at its source. */
export async function resolveRepositoryRoute<T extends RepositoryRoute>(
  request: Request,
  route: T,
) {
  const { owner, repo, ...rest } = route
  if (owner.startsWith('~') && repo.startsWith('~')) {
    return { ...rest, ownerId: owner.slice(1), repositoryId: repo.slice(1) }
  }
  const missing = () => privateJson({ status: 'not-found' }, 404)
  if (!repositoryPathName(repo) || owner.length > 39) return missing()
  const result = await withPrincipal(request, route, (actor) =>
    slugsForActor(actor, {
      subject: actor.subject,
      action: 'resolve',
      collection: 'Repository',
      username: owner,
      slug: repo,
    }),
  )
  if (result.status === 'unauthenticated') return privateJson({ status: result.status }, 401)
  if (result.status === 'forbidden') return privateJson({ status: result.status }, 403)
  if (result.status !== 'ok' || !result.slug) return missing()
  if (
    result.username.toLowerCase() !== owner.toLowerCase() ||
    result.slug.toLowerCase() !== repo.toLowerCase()
  ) {
    const url = new URL(request.url)
    url.pathname = url.pathname.replace(
      /^\/api\/repos\/[^/]+\/[^/]+/,
      '/api/repos/' + encodeURIComponent(result.username) + '/' + encodeURIComponent(result.slug),
    )
    return new Response(null, {
      status: 307,
      headers: { location: url.pathname + url.search, 'cache-control': 'private, no-store' },
    })
  }
  return { ...rest, ownerId: result.ownerId, repositoryId: result.id }
}
