/** Membership and role assignments belong to the same target account. */
export function mayManageOwners(
  subject: string,
  facts: { members: string[]; directOwners: string[] },
) {
  return facts.members.includes(subject) && facts.directOwners.includes(subject)
}
