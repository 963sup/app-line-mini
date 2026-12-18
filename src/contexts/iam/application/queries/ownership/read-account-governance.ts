import {
  effectiveDirectOwners,
  effectiveMembership,
} from '../../../domain/relationship/membership.ts'
import { mayManageOwners } from '../../../domain/relationship/ownership.ts'
import type { GovernedAccount } from '../../../domain/ownership/governed-account.ts'
import type { OwnershipFacts } from '../../../domain/relationship/ownership.ts'

type AffiliatedOrganization = OwnershipFacts & {
  id: string
  name: string
  version: number
  linkedTeams: Array<string>
}

/** An inherited team link may grant entry, never direct management of an organization. */
export async function readAccountGovernance(
  subject: string,
  accountId: string,
  read: (id: string) => Promise<GovernedAccount | undefined>,
  organizations: () => Promise<Array<AffiliatedOrganization>>,
) {
  const state = await read(accountId)
  if (state?.id !== accountId || !mayManageOwners(subject, state))
    return { status: 'forbidden' } as const
  if (state.kind === 'Organization') {
    const enterprise = state.enterpriseId ? await read(state.enterpriseId) : undefined
    return {
      status: 'ok',
      kind: 'Organization',
      organizationOwners: effectiveDirectOwners(state),
      owners:
        enterprise?.kind === 'Enterprise' && enterprise.id === state.enterpriseId
          ? effectiveDirectOwners(enterprise)
          : [],
    } as const
  }
  return {
    status: 'ok',
    kind: 'Enterprise',
    owners: effectiveDirectOwners(state),
    organizations: (await organizations()).map(
      ({ id, name, version, members, directOwners, linkedTeams }) => ({
        id,
        name,
        version,
        canEnter: effectiveMembership(
          { members, directOwners, enterpriseId: accountId, linkedTeams },
          state,
        ).members.includes(subject),
        canManage: mayManageOwners(subject, { members, directOwners }),
        linkedTeams,
      }),
    ),
  } as const
}
