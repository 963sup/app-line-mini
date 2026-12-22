import { manageOwnersContract } from '../../../../../contexts/governance/contracts/organization-ownership-manage-owners.contract'
import { manageTeamsContract } from '../../../../../contexts/governance/contracts/organization-team-manage-teams.contract'
import { postJson } from '../../../../../infrastructure/http/request/http-json-client.browser'
import type { AffiliationRow } from '@/contexts/governance/contracts/organization-client.api'
import { accountManagementScope } from '../account-query-keys.model'

export async function postAccountManagement(
  endpoint: 'manage-owners' | 'manage-teams',
  data: object,
) {
  return postJson(
    endpoint === 'manage-owners' ? manageOwnersContract.http.path : manageTeamsContract.http.path,
    data,
  )
}

export function ownershipOptions(subject: string, accountId: string) {
  return {
    queryKey: accountManagementScope(subject, accountId),
    queryFn: async () => {
      const response = await fetch(manageOwnersContract.http.path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'inspect', accountId }),
      })
      if (response.status === 403) return null
      if (!response.ok) throw response
      return (await response.json()).ownership as {
        version: number
        visible?: boolean
        affiliations?: Array<AffiliationRow>
      }
    },
  }
}
