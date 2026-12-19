import { isAccountMember } from './membership.ts'

export type OwnershipFacts = { members: Array<string>; directOwners: Array<string> }

export function preservesOwner(facts: OwnershipFacts) {
  return facts.directOwners.some((id) => mayManageOwners(id, facts))
}

export type OwnershipAction = 'add-member' | 'remove-member' | 'grant' | 'remove' | 'transfer'

/** Propose a roster change. The versioned service must check authority and the last effective Owner. */
export function changeOwnership(
  facts: OwnershipFacts,
  action: OwnershipAction,
  subject: string,
  userId: string,
) {
  if (action === 'add-member')
    return { ...facts, members: [...new Set([...facts.members, userId])] }
  if (action === 'remove' || action === 'remove-member')
    return {
      members: action === 'remove' ? facts.members : facts.members.filter((id) => id !== userId),
      directOwners: facts.directOwners.filter((id) => id !== userId),
    }
  if (!facts.members.includes(userId)) return null
  const owners = new Set(facts.directOwners)
  if (action === 'transfer') owners.delete(subject)
  owners.add(userId)
  return { ...facts, directOwners: [...owners] }
}

/** A direct Owner assignment is effective only while the actor remains a member. */
export function mayManageOwners(
  subject: string,
  facts: { members: ReadonlyArray<string>; directOwners: ReadonlyArray<string> },
) {
  return isAccountMember(subject, facts) && facts.directOwners.includes(subject)
}
