import { updateStatusContract } from '../../../../../contracts/iam-profile-update-status.contract.ts'
import { deleteProfileContract } from '../../../../../contracts/iam-profile-delete-profile.contract.ts'
import { updateLocaleContract } from '../../../../../contracts/iam-profile-update-locale.contract.ts'
import { readCurrentUserContract } from '../../../../../contracts/iam-profile-read-current-user.contract.ts'
/** @publicHttpRoute /api/user/ */
import { userProfileContract } from '../../../../../contracts/iam-profile-user-profile.contract.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  changeUserProfile,
  readManagedUsername,
  readPublicProfileForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'

export function manageUserProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, userProfileContract, async (input) => {
    const result = await httpResult(withPrincipal(request, input, changeUserProfile))
    if (result.status !== 'ok') return result
    if (!('user' in result)) throw Error('Missing updated user')
    return result
  })
}

export function readCurrentUser({ request }: { request: Request }) {
  return contractJsonEndpoint(request, readCurrentUserContract, (input) =>
    httpResult(
      withPrincipal(request, input, async (actor) => {
        const subject = actor.subject
        const [user, login] = await Promise.all([
          readPublicProfileForActor(actor, { subject, profileId: subject }),
          readManagedUsername(actor, { subject, target: { kind: 'User', id: subject } }),
        ])
        if (user.status !== 'ok') return user
        if (login.status !== 'current' && login.status !== 'unassigned')
          return { status: 'not-found' } as const
        const profile = user.profile
        return {
          status: 'ok',
          id: profile.id,
          node_id: 'User:' + profile.id,
          url: new URL('/api/user', request.url).href,
          repos_url: new URL('/api/user/repos', request.url).href,
          html_url:
            login.status === 'current'
              ? new URL('/' + encodeURIComponent(login.username), request.url).href
              : null,
          login: login.status === 'current' ? login.username : null,
          name: profile.displayName,
          type: 'User',
          email: profile.publicEmail ?? null,
          blog: profile.blog ?? null,
          twitter_username: profile.twitterUsername ?? null,
          hireable: profile.hireable ?? null,
          bio: profile.bio ?? null,
          company: profile.company ?? null,
          location: profile.location ?? null,
          avatar_url: profile.avatarUrl ?? null,
        } as const
      }),
    ),
  )
}

export function updateLocale({ request }: { request: Request }) {
  return contractJsonEndpoint(request, updateLocaleContract, (input) =>
    httpResult(withPrincipal(request, input, changeUserProfile)),
  )
}

export function deleteProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, deleteProfileContract, (input) =>
    httpResult(withPrincipal(request, input, changeUserProfile)),
  )
}

export function updateStatus({ request }: { request: Request }) {
  return contractJsonEndpoint(request, updateStatusContract, (input) =>
    httpResult(withPrincipal(request, input, changeUserProfile)),
  )
}
