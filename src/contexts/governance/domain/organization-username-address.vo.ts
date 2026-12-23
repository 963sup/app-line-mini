import { namespaceEntry } from './organization-account-addressing.aggregate.ts'
import type { Namespace, UsernameTarget } from './organization-account-addressing.aggregate.ts'

export const addressBatchLimit = 100
export type AddressTarget =
  | UsernameTarget
  | Readonly<{ kind: 'Repository' | 'Team'; ownerId: string; id: string }>
export type PublicAddress = Readonly<{
  username: string
  displayName?: string
  slug: string | null
}>
export type ChildScope = Exclude<Namespace, 'platform'>

/** Storage-independent identity shared by slug claims, alias verification and bulk reads. */
export function slugTarget(
  { owner, collection }: ChildScope,
  { id, generation }: { id: string; generation: string },
) {
  return {
    kind: collection,
    id: JSON.stringify([owner.kind, owner.id, collection, id, generation]),
  }
}

export function initialAddress(
  scope: ChildScope,
  binding: { id: string; generation: string },
  displayName: string,
) {
  const name = namespaceEntry(scope, displayName.trim().replace(/ +/g, '-'))
  if (name) return { ...name, target: slugTarget(scope, binding) }
}

/** Public account relationship templates follow the shared login namespace. */
export function accountProfilePaths(login: string, origin: string) {
  const html_url = origin + '/' + encodeURIComponent(login)
  const url = origin + '/api/users/' + encodeURIComponent(login)
  return {
    url,
    html_url,
    followers_url: url + '/followers',
    following_url: url + '/following{/other_user}',
    gists_url: url + '/gists{/gist_id}',
    starred_url: url + '/starred{/owner}{/repo}',
    subscriptions_url: url + '/subscriptions',
    organizations_url: url + '/orgs',
    received_events_url: url + '/received_events',
  }
}
