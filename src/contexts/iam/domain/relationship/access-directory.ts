export function canEnterAccount(subject: string, memberId: string) {
  return subject === memberId
}

export function canEnterTeam(
  subject: string,
  selectedAccountMembers: Array<string>,
  ownerMembers: Array<string>,
  teamMembers: Array<string>,
) {
  return (
    selectedAccountMembers.includes(subject) &&
    ownerMembers.includes(subject) &&
    teamMembers.includes(subject)
  )
}
