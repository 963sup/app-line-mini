export type OwnershipFacts = { members: string[]; directOwners: string[] }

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
