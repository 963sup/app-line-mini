import { maintainsTeam } from './organization-membership.aggregate.ts'
import { reparentTeam } from './organization-structure-hierarchy.policy.ts'
import type { GovernedAccount } from './organization-account-governed-account.entity.ts'
import type { Team } from './organization-account-team.entity.ts'

/** A request lives for exactly the resulting account revision. Any intervening change invalidates it. */
export function reviewParent(
  state: GovernedAccount,
  subject: string,
  owner: boolean,
  childId: string,
  parent: string,
  review: 'request' | 'approve' | 'reject' | 'cancel',
): Array<Team> | undefined {
  if (state.kind !== 'Organization') return
  const teams = state.teams ?? []
  const child = teams.find((t) => t.id === childId && t.ownerAccountId === state.id)
  if (!child || child.parentTeamId === parent) return
  const moved = reparentTeam(teams, state.id, childId, parent)
  if (!moved) return
  const pending = child.pendingParent
  if (review === 'request') {
    const fromChild = maintainsTeam(subject, state, childId)
    if (fromChild === maintainsTeam(subject, state, parent) || pending?.version === state.version)
      return
    return teams.map((t) =>
      t === child
        ? { ...t, pendingParent: { parent, by: subject, fromChild, version: state.version + 1 } }
        : t,
    )
  }
  if (!pending || pending.version !== state.version || pending.parent !== parent) return
  if (review === 'cancel') {
    if (subject !== pending.by) return
  } else {
    if (
      subject === pending.by ||
      (!owner && !maintainsTeam(subject, state, pending.fromChild ? parent : childId))
    )
      return
    if (!maintainsTeam(pending.by, state, pending.fromChild ? childId : parent)) return
  }
  return (review === 'approve' ? moved : teams).map((t) => {
    if (t.id !== childId) return t
    const next = { ...t }
    delete next.pendingParent
    return next
  })
}
