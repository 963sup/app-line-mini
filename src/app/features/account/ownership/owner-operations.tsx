import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/account/contracts/operations/ownership/manage-owners.contract.ts'
import { contract as teams } from '../../../../contexts/account/contracts/operations/team/manage-teams.contract.ts'
import type { AccountDirectoryEntry } from '../../../../contexts/account/contracts/client.ts'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { accountManagementScope } from '../query-keys'
import { accountDirectoryScope } from '../directory/account-directory'
import { postAccountManagement } from './account-management-queries'

/** Direct Owner changes share the source account version and the existing ownership transaction. */
export function OwnerOperations({ subject, accountId }: { subject: string; accountId: string }) {
  const [userId, setUserId] = useState('')
  const cache = useQueryClient()
  const key = accountManagementScope(subject, accountId)
  // The normal ownership query caches only the version; this projection also reads current membership.
  const query = useQuery({
    queryKey: [...key, 'owner-operations'],
    queryFn: async () => {
      const input = accountId.startsWith('enterprise:')
        ? contract.actions.inspectEnterprise.input
        : contract.actions.inspectOrganization.input
      const response = await postAccountManagement(
        'manage-owners',
        v.parse(input, { action: 'inspect', accountId }),
      )
      const result = v.parse(contract.actions.inspectOrganization.output, await response.json())
      if (result.status !== 'ok') throw result
      return result.ownership
    },
  })
  const change = useMutation({
    mutationFn: async (action: 'grant' | 'remove' | 'transfer') => {
      const input = v.parse(contract.actions[action].input, {
        action,
        accountId,
        userId,
        expectedVersion: query.data?.version,
      })
      await postAccountManagement('manage-owners', input)
    },
    onSettled: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: accountDirectoryScope(subject) }),
      ]),
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return <p role="status">載入 Owner…</p>
  const data = query.data
  return (
    <div className="grid gap-2">
      <p>目前直接 Owner：{data.directOwners.join('、') || '無'}</p>
      <label>
        成員
        <NativeSelect value={userId} onChange={(event) => setUserId(event.target.value)}>
          <NativeSelectOption value="">選擇成員</NativeSelectOption>
          {[...new Set([...data.members, ...data.directOwners])].map((id) => (
            <NativeSelectOption key={id} value={id}>
              {id}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <Button
        disabled={
          !data.members.includes(userId) ||
          data.directOwners.includes(userId) ||
          change.isPending ||
          query.isFetching
        }
        onClick={() => change.mutate('grant')}
      >
        授予 Owner
      </Button>
      <Button
        variant="outline"
        disabled={!data.directOwners.includes(userId) || change.isPending || query.isFetching}
        onClick={() => change.mutate('remove')}
      >
        移除 Owner
      </Button>
      <Button
        variant="outline"
        disabled={
          !data.members.includes(userId) ||
          userId === subject ||
          change.isPending ||
          query.isFetching
        }
        onClick={() => change.mutate('transfer')}
      >
        移轉 Owner
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}

export function EnterpriseAffiliation({
  subject,
  organization,
  accounts,
}: {
  subject: string
  organization: AccountDirectoryEntry
  accounts: readonly AccountDirectoryEntry[]
}) {
  const [enterpriseId, setEnterpriseId] = useState(organization.enterpriseId ?? '')
  const cache = useQueryClient()
  const key = accountManagementScope(subject, organization.id)
  const query = useQuery({
    queryKey: [...key, 'affiliation'],
    queryFn: async () => {
      const response = await postAccountManagement('manage-owners', {
        action: 'inspect',
        accountId: organization.id,
      })
      const result = v.parse(contract.actions.inspectOrganization.output, await response.json())
      if (result.status !== 'ok') throw result
      return result.ownership
    },
  })
  const change = useMutation({
    mutationFn: async (action: 'affiliate' | 'detach') => {
      const input = v.parse(teams.actions[action].input, {
        action,
        accountId: organization.id,
        enterpriseId: action === 'detach' ? organization.enterpriseId : enterpriseId,
        expectedVersion: query.data?.version,
      })
      await postAccountManagement('manage-teams', input)
    },
    onSettled: () =>
      Promise.all([
        cache.invalidateQueries({ queryKey: key }),
        cache.invalidateQueries({ queryKey: accountDirectoryScope(subject) }),
      ]),
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return <p role="status">載入歸附資格…</p>
  return (
    <div className="grid gap-2">
      <p>
        目前所屬企業：
        {accounts.find((entry) => entry.id === organization.enterpriseId)?.name ??
          organization.enterpriseId ??
          '無'}
      </p>
      <label>
        企業
        <NativeSelect
          value={enterpriseId}
          onChange={(event) => setEnterpriseId(event.target.value)}
        >
          <NativeSelectOption value="">選擇企業</NativeSelectOption>
          {accounts
            .filter((entry) => entry.kind === 'Enterprise')
            .map((entry) => (
              <NativeSelectOption key={entry.id} value={entry.id}>
                {entry.name}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </label>
      <Button
        disabled={
          !enterpriseId || !!organization.enterpriseId || change.isPending || query.isFetching
        }
        onClick={() => change.mutate('affiliate')}
      >
        歸附企業
      </Button>
      <Button
        variant="outline"
        disabled={!organization.enterpriseId || change.isPending || query.isFetching}
        onClick={() => change.mutate('detach')}
      >
        解除歸附
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
