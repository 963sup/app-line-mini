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
  return contractJsonEndpoint(
    request,
    userProfileContract,
    (input) => httpResult(withPrincipal(request, input, changeUserProfile)),
    {},
    (body) =>
      body && typeof body === 'object' && !('action' in body)
        ? { ...body, action: 'rename' }
        : body,
  )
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
          login: login.status === 'current' ? login.username : null,
          name: profile.displayName,
          type: 'User',
          bio: profile.bio ?? null,
          company: profile.company ?? null,
          location: profile.location ?? null,
          avatar_url: profile.avatarUrl ?? null,
        } as const
      }),
    ),
  )
}
