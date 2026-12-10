export function canEnterTeam(
  subject: string,
  selectedAccountMembers: string[],
  ownerMembers: string[],
  teamMembers: string[],
) {
  return (
    selectedAccountMembers.includes(subject) &&
    ownerMembers.includes(subject) &&
    teamMembers.includes(subject)
  )
}
