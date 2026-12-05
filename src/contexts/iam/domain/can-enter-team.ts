export function canEnterTeam(subject: string, workspaceMembers: string[], ownerMembers: string[], teamMembers: string[]) {
  return workspaceMembers.includes(subject) && ownerMembers.includes(subject) && teamMembers.includes(subject)
}
