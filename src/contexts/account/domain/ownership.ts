export type OwnershipFacts = { members: string[]; directOwners: string[] }

export function preservesOwner(facts: OwnershipFacts) {
  return facts.directOwners.some(id => facts.members.includes(id))
}
