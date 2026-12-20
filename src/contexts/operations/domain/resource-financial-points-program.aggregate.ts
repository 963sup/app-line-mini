export type PointsIssuer = Readonly<{ enterpriseId: string }>
export function issuerIdentity(enterpriseId: string): PointsIssuer {
  return { enterpriseId }
}
export function matchesIssuer(record: PointsIssuer, issuerId: string): boolean {
  return issuerId.startsWith('enterprise:') && record.enterpriseId === issuerId
}

/** A program's identity is its issuer, not its current participants. */
export type PointsProgram = PointsIssuer &
  Readonly<{
    name: string
    createdAt: number
    createdBy: string
  }>
