import type {
  OwnershipAction,
  OwnershipFacts,
} from '../../../../../relationship/contracts/index.ts'

export type OwnershipRecord = OwnershipFacts & { version: number }
type ChangeResult =
  | { status: 'ok'; version: number }
  | { status: 'invalid' | 'forbidden' | 'conflict' | 'last-owner' }
type ChangeOwnership = (
  subject: string,
  intent: { accountId: string; expectedVersion: number; action: OwnershipAction; userId: string },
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
  ) => Promise<
    { status: 'ok'; ownership: OwnershipRecord & { visible: boolean } } | { status: 'forbidden' }
  >
  setVisibility: (
    subject: string,
    accountId: string,
    version: number,
    visible: boolean,
  ) => Promise<ChangeResult>
  rename: (
    subject: string,
    accountId: string,
    version: number,
    name: string,
  ) => Promise<ChangeResult>
  remove: (subject: string, accountId: string, version: number) => Promise<ChangeResult>
  change: ChangeOwnership
}
