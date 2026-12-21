import { resourceRefKey } from '../../../core/resource/resource-ref.core.ts'
import { namespaceEntry } from '../domain/organization-account-addressing.aggregate.ts'
import {
  mentionedTeamMembers,
  teamMentionKeys,
} from '../domain/organization-membership-team-mentions.service.ts'
import { slugTarget } from '../domain/organization-username-address.vo.ts'
import type { SlugStore } from '../ports/outbound/organization-slug-store.out-port.ts'
import type { TeamManagement } from '../ports/outbound/organization-manage-teams.out-port.ts'

/** Resolve current team names and roster candidates in the caller's transaction.
 * Repository still checks each account and its source access before recording a mention.
 */
export async function teamMentionCandidates(
  ownerId: string,
  subject: string,
  body: string,
  sources: () => {
    read: TeamManagement['read']
    accounts: (
      subject: string,
      owners: Array<{ kind: 'Organization'; id: string }>,
    ) => Promise<ReadonlyMap<string, { name: string }>>
    slugs: Pick<SlugStore, 'binding' | 'current'>
  },
) {
  if (!ownerId.startsWith('organization:')) return []
  const { read, accounts, slugs } = sources()
  const org = await read(ownerId)
  if (org?.kind !== 'Organization' || org.id !== ownerId) return []
  const owner = { kind: 'Organization' as const, id: ownerId }
  const username = (await accounts(subject, [owner])).get(resourceRefKey(owner))?.name
  const enterprise =
    org.enterpriseId && org.linkedTeams?.length ? await read(org.enterpriseId) : undefined
  const ids = new Set<string>()
  for (const key of teamMentionKeys(body, username)) {
    const remote = key.startsWith('ent:')
    const root = remote ? enterprise : org
    if (!root || root.id !== (remote ? org.enterpriseId : ownerId)) continue
    const namespace = { owner: { kind: root.kind, id: root.id }, collection: 'Team' as const }
    const entry = namespaceEntry(namespace, remote ? key.slice(4) : key)
    if (!entry) continue
    const binding = await slugs.binding(entry.key)
    if (!binding) continue
    const id = root.id + '/' + binding.id
    const team = root.teams?.find((t) => t.id === id && t.ownerAccountId === root.id)
    if (!team || team.incarnation !== binding.generation) continue
    if ((await slugs.current(slugTarget(namespace, binding).id))?.name === entry.name) ids.add(id)
  }
  return mentionedTeamMembers(org, enterprise, subject, ids)
}
