import type { OwnershipFacts } from '../../../../domain/ownership/ownership.ts'

export type OwnershipRecord = OwnershipFacts & { version: number }
type ChangeResult =
  | { status: 'ok'; version: number }
  | { status: 'invalid' | 'forbidden' | 'conflict' | 'last-owner' }
type ChangeOwnership = (
  subject: string,
  accountId: string,
  version: number,
  update: (facts: OwnershipFacts) => OwnershipFacts | null,
  userToVerify?: string,
) => Promise<ChangeResult>
export type OwnershipServices = {
  create: (
    accountId: string,
    subject: string,
    name?: string,
    organizationId?: string,
  ) => Promise<ChangeResult>
  inspect: (
    accountId: string,
    subject: string,
  ) => Promise<{ status: 'ok'; ownership: OwnershipRecord } | { status: 'forbidden' }>
  rename: (
    subject: string,
    accountId: string,
    version: number,
    name: string,
  ) => Promise<ChangeResult>
  remove: (subject: string, accountId: string, version: number) => Promise<ChangeResult>
  change: ChangeOwnership
}
