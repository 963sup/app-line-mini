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

/** A program's identity is its issuer, not its current participants. */
export type PointsProgram = PointsIssuer & {
  name: string
  createdAt: number
  createdBy: string
}
