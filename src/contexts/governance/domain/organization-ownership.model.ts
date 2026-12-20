export type OwnershipFacts<TRoster extends ReadonlyArray<string> = Array<string>> = {
  members: TRoster
  directOwners: TRoster
}
/** Read evidence must identify the governing account and the observed revision. */
export type OwnershipSnapshot = OwnershipFacts<ReadonlyArray<string>> & {
  id: string
  version: number
}

export function preservesOwner(facts: OwnershipFacts) {
  return effectiveDirectOwners(facts).length > 0
}

export type OwnershipAction = 'add-member' | 'remove-member' | 'grant' | 'remove' | 'transfer'

/** A roster addition must never activate a dormant direct assignment. */
export function admitDirectMember(facts: OwnershipFacts, userId: string) {
  if (!facts.members.includes(userId) && facts.directOwners.includes(userId)) return null
  return { ...facts, members: [...new Set([...facts.members, userId])] }
}

/** Propose a roster change. The versioned service must check authority and the last effective Owner. */
export function changeOwnership(
  facts: OwnershipFacts,
  action: OwnershipAction,
  subject: string,
  userId: string,
) {
  if (action === 'add-member') return admitDirectMember(facts, userId)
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
export function mayManageOwners(subject: string, facts: OwnershipFacts<ReadonlyArray<string>>) {
  return facts.members.includes(subject) && facts.directOwners.includes(subject)
}

/** Filter direct assignments against the original roster before adding inherited members. */
export function effectiveDirectOwners(account: OwnershipFacts<ReadonlyArray<string>>) {
  return account.directOwners.filter((uid) => account.members.includes(uid))
}

/** A consumer may narrow owner authority, never replace the direct roster check. */
export function permitsOwnerAction<T extends OwnershipFacts>(
  subject: string,
  facts: T,
  restrict?: (subject: string, facts: T) => boolean,
) {
  return mayManageOwners(subject, facts) && (!restrict || restrict(subject, facts))
}

function sameMembers(left: Array<string>, right: Array<string>) {
  const ids = new Set(left)
  return left.length === right.length && right.every((id) => ids.delete(id))
}

/** A single decision for both the membership and direct-owner operations. */
export function decideRosterChange(
  { members, directOwners }: OwnershipFacts,
  action: OwnershipAction,
  subject: string,
  userId: string,
) {
  const next = changeOwnership({ members, directOwners }, action, subject, userId)
  if (!next) return { status: 'invalid' } as const
  if (!preservesOwner(next)) return { status: 'last-owner' } as const
  if (sameMembers(members, next.members) && sameMembers(directOwners, next.directOwners))
    return { status: 'unchanged' } as const
  return { status: 'replace', next } as const
}
