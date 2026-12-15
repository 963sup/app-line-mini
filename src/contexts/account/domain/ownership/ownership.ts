import type { Team } from '../team/team.ts'

export type OwnershipFacts = { members: Array<string>; directOwners: Array<string> }

/** Shared governance facts, versioned separately for each owning account. */
export type GovernanceState = OwnershipFacts & {
  version: number
  name?: string
  teams?: Array<Team>
}

/** Both governance roots start with the initiating User as their only effective Owner. */
export function initialGovernance(subject: string, name?: string): GovernanceState {
  return {
    version: 1,
    members: [subject],
    directOwners: [subject],
    ...(name !== undefined && { name }),
  }
}

export function preservesOwner(facts: OwnershipFacts) {
  return facts.directOwners.some((id) => facts.members.includes(id))
}

export function changeDirectOwners(
  facts: OwnershipFacts,
  action: 'grant' | 'remove' | 'transfer',
  subject: string,
  userId: string,
) {
  if (action === 'remove')
    return { ...facts, directOwners: facts.directOwners.filter((id) => id !== userId) }
  if (!facts.members.includes(userId)) return null
  const owners = new Set(facts.directOwners)
  if (action === 'transfer') owners.delete(subject)
  owners.add(userId)
  return { ...facts, directOwners: [...owners] }
}
