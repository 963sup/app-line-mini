import type { GovernedAccount } from './organization-account-governed-account.entity.ts'
import { parseSlug } from '../../../core/resource/resource-namespace.core.ts'

export function teamMentionKeys(body: string, username?: string) {
  const keys = new Set<string>()
  for (const [, scope, ent, slug] of body.matchAll(
    /(?:^|[^\p{L}\p{N}_@])@([a-z0-9-]*)\/(ent:)?([a-z0-9_-]+)(?![/\p{L}\p{N}_-])/giu,
  )) {
    if (scope ? scope.toLowerCase() !== username : !ent) continue
    const name = parseSlug(slug)
    if (name) keys.add((ent ? 'ent:' : '') + name)
    if (keys.size === 20) break
  }
  return [...keys]
}

/** A resolved slug is only an identity. The live roster still decides eligibility. */
export function mentionedTeamMembers(
  org: GovernedAccount,
  enterprise: GovernedAccount | undefined,
  actor: string,
  ids: ReadonlySet<string>,
) {
  if (org.kind !== 'Organization') return []
  const local = (org.teams ?? []).filter((t) => t.ownerAccountId === org.id && t.visible)
  const linked =
    enterprise?.kind === 'Enterprise' && enterprise.id === org.enterpriseId
      ? (enterprise.teams ?? []).filter(
          (t) => t.ownerAccountId === enterprise.id && org.linkedTeams?.includes(t.id),
        )
      : []
  const eligible = new Set(org.members)
  const remote = new Set(enterprise?.members)
  for (const team of linked) for (const uid of team.members) if (remote.has(uid)) eligible.add(uid)
  if (!eligible.has(actor)) return []
  const members = new Set<string>()
  const matched = new Set(
    local.filter((t) => ids.has(t.id) && t.notifications !== false).map((t) => t.id),
  )
  for (const id of matched)
    for (const child of local) if (child.parentTeamId === id) matched.add(child.id)
  for (const team of local)
    if (matched.has(team.id))
      for (const uid of team.members) if (eligible.has(uid)) members.add(uid)
  for (const team of linked)
    if (ids.has(team.id) && team.notifications !== false)
      for (const uid of team.members) if (remote.has(uid)) members.add(uid)
  members.delete(actor)
  return [...members]
}
