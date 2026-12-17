/** Legacy organization identity survives only for historical reads; new programs use enterpriseId. */
export type PointsIssuer =
  | { enterpriseId: string; organizationId?: never }
  | { enterpriseId?: never; organizationId: string }

/** The original document keys remain stable; the enterprise namespace is distinct. */
export function issuerIdentity(issuerId: string): PointsIssuer {
  return issuerId.startsWith('enterprise:')
    ? { enterpriseId: issuerId }
    : { organizationId: issuerId }
}

/** A delegated organization's ID is a grant source, never a second issuer on the ledger. */
export function matchesIssuer(record: PointsIssuer, issuerId: string): boolean {
  const expected = issuerIdentity(issuerId)
  return (
    record.enterpriseId === expected.enterpriseId &&
    record.organizationId === expected.organizationId
  )
}

/** A program's identity is its issuer, not its current participants. */
export type PointsProgram = PointsIssuer & {
  name: string
  createdAt: number
  createdBy: string
}
