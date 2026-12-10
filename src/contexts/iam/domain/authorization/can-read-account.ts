export function canReadAccount(principalId: string, accountId: string): boolean {
  return principalId.length > 0 && principalId === accountId
}

export function canReadPublicProfile(principalId: string): boolean {
  return principalId.trim().length > 0
}
