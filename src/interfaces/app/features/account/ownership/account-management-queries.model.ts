import { manageOwnersContract } from '../../../../../contexts/governance/contracts/organization-ownership-manage-owners.contract'
import { manageTeamsContract } from '../../../../../contexts/governance/contracts/organization-team-manage-teams.contract'
import * as v from 'valibot'
import { manageOwners } from '../../../../../contexts/governance/adapters/inbound/functions/iam/ownership/manage-owners.functions'
import { manageTeams } from '../../../../../contexts/governance/adapters/inbound/functions/iam/team/manage-teams.functions'
import { accountManagementScope } from '../account-query-keys.model'

export async function postAccountManagement(
  endpoint: 'manage-owners' | 'manage-teams',
  data: object,
) {
  const fields = Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined))
  const result =
    endpoint === 'manage-owners'
      ? await manageOwners({ data: v.parse(manageOwnersContract.input, fields) })
      : await manageTeams({ data: v.parse(manageTeamsContract.input, fields) })
  if (result.status !== 'ok') throw result
  return result
}

export function ownershipOptions(subject: string, accountId: string) {
  return {
    queryKey: accountManagementScope(subject, accountId),
    queryFn: async () => {
      const response = await manageOwners({ data: { action: 'inspect', accountId } })
      if (response.status === 'forbidden') return null
      if (response.status !== 'ok' || !('ownership' in response)) throw response
      return response.ownership
    },
  }
}
