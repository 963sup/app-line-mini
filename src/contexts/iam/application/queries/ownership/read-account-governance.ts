import { effectiveMembership } from '../../../domain/relationship/membership.ts'
import { mayManageOwners } from '../../../domain/relationship/ownership.ts'
import type { GovernedAccount } from '../../../domain/ownership/governed-account.ts'
import type { OwnershipFacts } from '../../../domain/relationship/ownership.ts'

type AffiliatedOrganization = OwnershipFacts & {
  id: string
  name: string
  version: number
  linkedTeams: Array<string>
}

function activeOwners(account: OwnershipFacts) {
  return account.directOwners.filter((id) => account.members.includes(id))
}

/** An inherited team link may grant entry, never direct management of an organization. */
export async function readAccountGovernance(
  subject: string,
  accountId: string,
  read: (id: string) => Promise<GovernedAccount | undefined>,
  organizations: () => Promise<Array<AffiliatedOrganization>>,
) {
  const state = await read(accountId)
  if (!state || !mayManageOwners(subject, state)) return { status: 'forbidden' } as const
  if (state.kind === 'Organization') {
    const enterprise = state.enterpriseId ? await read(state.enterpriseId) : undefined
    return {
      status: 'ok',
      kind: 'Organization',
      organizationOwners: activeOwners(state),
      owners: enterprise?.kind === 'Enterprise' ? activeOwners(enterprise) : [],
    } as const
  }
  return {
    status: 'ok',
    kind: 'Enterprise',
    owners: activeOwners(state),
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
