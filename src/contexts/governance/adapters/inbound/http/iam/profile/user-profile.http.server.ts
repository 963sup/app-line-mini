import type { Principal } from '../../../../../../../core/identity/identity-principal.core.ts'
import {
  publicUserIdentity,
  readCurrentUserContract,
} from '../../../../../contracts/iam-profile-read-current-user.contract.ts'
/** @publicHttpRoute /api/user/ */
import { userProfileContract } from '../../../../../contracts/iam-profile-user-profile.contract.ts'
import {
  contractJsonEndpoint,
  httpResult,
} from '../../../../../../../infrastructure/http/response/http-json-endpoint.server.ts'
import { withPrincipal } from '../../../../../../../bootstrap/bootstrap-public.server.ts'
import {
  changeUserProfile,
  ownPublicationCounts,
  readAccountForActor,
  readManagedUsername,
  readPublicProfileForActor,
} from '../../../../../../../bootstrap/operations/account/account-public.server.ts'

export function manageUserProfile({ request }: { request: Request }) {
  return contractJsonEndpoint(request, userProfileContract, async (input) => {
    return httpResult(
      withPrincipal(request, input, async (actor, command) => {
        const result = await changeUserProfile(actor, command)
        if (result.status !== 'ok') return result
        return currentProfile(request, actor)
      }),
    )
  })
}

export function readCurrentUser({ request }: { request: Request }) {
  return contractJsonEndpoint(request, readCurrentUserContract, (input) =>
    httpResult(withPrincipal(request, input, (actor) => currentProfile(request, actor))),
  )
}

async function currentProfile(request: Request, actor: Principal) {
  const subject = actor.subject
  const [user, login, account] = await Promise.all([
    readPublicProfileForActor(actor, { subject, profileId: subject }),
    readManagedUsername(actor, { subject, target: { kind: 'User', id: subject } }),
    readAccountForActor(actor, {}),
  ])
  if (account.status !== 'ok') return account
  if (user.status !== 'ok') return user
  if (login.status !== 'current' && login.status !== 'unassigned')
    return { status: 'not-found' } as const
  const counts = await ownPublicationCounts(actor)
  if (
    !counts ||
    !user.updatedAt ||
    user.followersCount === undefined ||
    user.followingCount === undefined
  )
    return { status: 'not-found' } as const
  const profile = user.profile
  return {
    status: 'ok',
    ...(login.status === 'current'
      ? publicUserIdentity(request, login.username, profile.id)
      : {
          id: profile.id,
          node_id: 'User:' + profile.id,
          url: new URL('/api/user', request.url).href,
          repos_url: new URL('/api/user/repos', request.url).href,
          login: null,
          html_url: null,
          gravatar_id: null,
          site_admin: false,
          events_url: null,
          followers_url: null,
          following_url: null,
          gists_url: null,
          starred_url: null,
          subscriptions_url: null,
          organizations_url: null,
          received_events_url: null,
        }),
    ...counts,
    updated_at: user.updatedAt,
    followers: user.followersCount,
    following: user.followingCount,
    created_at: account.account.createdAt,
    name: profile.displayName,
    type: 'User',
    email: profile.publicEmail ?? null,
    blog: profile.blog ?? null,
    twitter_username: profile.twitterUsername ?? null,
    hireable: profile.hireable ?? null,
    bio: profile.bio ?? null,
    company: profile.company ?? null,
    location: profile.location ?? null,
    avatar_url: profile.avatarUrl ?? new URL('/account-avatar.svg', request.url).href,
  } as const
}
