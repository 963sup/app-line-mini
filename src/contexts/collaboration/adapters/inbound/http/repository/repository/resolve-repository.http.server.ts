import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import { slugsForActor } from '../../../../../../../bootstrap/operations/account/account-public.server.ts'
import { privateJson } from '../../../../../../../infrastructure/http/response/http-private-json.server.ts'
import {
  parseSlug,
  repositoryPathName,
} from '../../../../../../../core/resource/resource-location.core.ts'

export type RepositoryRoute = { owner: string; repo: string }

/** Resolve only public addresses. Each source operation still verifies access. */
export async function resolveRepositoryRoute<T extends RepositoryRoute>(
  request: Request,
  route: T,
) {
  const { owner, repo, ...rest } = route
  const missing = () => privateJson({ status: 'not-found', message: 'Not Found' }, 404)
  if (!repositoryPathName(repo) || !parseSlug(owner) || owner.length > 39 || owner.includes('_'))
    return missing()
  const result = await withPrincipal(request, route, (actor) =>
    slugsForActor(actor, {
      subject: actor.subject,
      action: 'resolve',
      collection: 'Repository',
      username: owner,
      slug: repo,
    }),
  )
  if (result.status === 'unauthenticated')
    return privateJson({ status: result.status, message: 'Requires authentication' }, 401)
  if (result.status === 'forbidden')
    return privateJson({ status: result.status, message: 'Forbidden' }, 403)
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
