type Eligibility = { members: string[]; directOwners: string[] }

export type ChangeEligibility = (subject: string, accountId: string, version: number,
  update: (facts: Eligibility) => Eligibility, userToVerify?: string) =>
  Promise<{ status: string; version?: number }>
