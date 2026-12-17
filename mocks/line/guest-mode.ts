export function guestMode(value: string | undefined) {
  return value === 'guest' || value === 'member' || value === 'collaborator'
}
