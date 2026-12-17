export function guestMode(value: string | undefined) {
  return value === 'summary' || value === 'guest' || value === 'member' || value === 'collaborator'
}
