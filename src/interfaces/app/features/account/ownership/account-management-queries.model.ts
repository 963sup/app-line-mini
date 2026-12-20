import type { AffiliationRow } from '@/contexts/governance/contracts/organization-client.api'
import { accountManagementScope } from '../account-query-keys.model'

export async function postAccountManagement(
  endpoint: 'manage-owners' | 'manage-teams',
  data: object,
) {
  const response = await fetch('/api/account/' + endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(data),
  })
  if (!response.ok) throw response
  return response
}

export function ownershipOptions(subject: string, accountId: string) {
  return {
    queryKey: accountManagementScope(subject, accountId),
    queryFn: async () => {
      const response = await fetch('/api/account/manage-owners', {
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
