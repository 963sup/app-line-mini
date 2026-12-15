export type Eligibility = { members: Array<string>; directOwners: Array<string> }
export type EligibilityAction = 'add-member' | 'remove-member' | 'revoke-owner'

export function changeEligibility(
  facts: Eligibility,
  action: EligibilityAction,
  userId: string,
): Eligibility {
  if (action === 'add-member')
    return { ...facts, members: [...new Set([...facts.members, userId])] }
  const directOwners = facts.directOwners.filter((id) => id !== userId)
  return {
    directOwners,
    members:
      action === 'remove-member' ? facts.members.filter((id) => id !== userId) : facts.members,
  }
}
