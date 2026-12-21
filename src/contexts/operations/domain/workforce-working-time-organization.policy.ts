/** The account port resolves membership and effective ownership inside the same transaction. */
export function permitsWorkManagement(input: {
  organization: boolean
  owner: boolean
  member: boolean
  self: boolean
  review: boolean
}) {
  return input.organization && input.owner && input.member && !(input.self && input.review)
}

/** Generation is local to each Repository, never inherited from the checkout that triggered a read. */
export function includesWorkObservation(
  organizationId: string,
  subject: string,
  repository: { ownerId: string; ownerGeneration: number },
  observation: { subject: string; ownerGeneration: number },
) {
  return (
    repository.ownerId === organizationId &&
    observation.subject === subject &&
    observation.ownerGeneration === repository.ownerGeneration
  )
}
