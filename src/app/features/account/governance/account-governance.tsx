import { Button } from '@/shadcn/components/ui/button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { run } from '../../../../routes/functions/account/governance/read-governance.functions'
import { failureText } from '@/app/feedback/failure-text'
import { accountDirectoryScope } from '../directory/account-directory'
import { accountManagementScope } from '../query-keys'
export function AccountGovernance({
  subject,
  accountId,
  view,
  teamId,
  renderOrganization,
}: {
  subject: string
  accountId: string
  view: 'owners' | 'organizations'
  teamId?: string
  renderOrganization?: (id: string, name: string) => ReactNode
}) {
  const client = useQueryClient(),
    queryKey = [...accountManagementScope(subject, accountId), 'governance']
  const query = useQuery({ queryKey, queryFn: () => run({ data: { subject, accountId } }) })
  const change = useMutation({
    mutationFn: async (input: {
      action: 'link' | 'unlink'
      accountId: string
      expectedVersion: number
    }) => {
      const res = await fetch('/api/account/manage-teams', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...input, teamId }),
      })
      if (!res.ok) throw res
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: accountDirectoryScope(subject) }),
      ]),
  })
  if (query.isPending) return <p role="status">載入治理資料…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const data = query.data
  if (data.status !== 'ok') return <p>需要帳戶管理權限。</p>
  if (view === 'owners')
    return (
      <ul>
        {data.owners.map((id) => (
          <li key={id}>{id}</li>
        ))}
      </ul>
    )
  if (data.kind !== 'Enterprise') return null
  return (
    <>
      <ul>
        {data.organizations.map((org) => (
          <li key={org.id}>
            {org.canEnter && renderOrganization ? renderOrganization(org.id, org.name) : org.name}
            {teamId &&
              (org.canManage ? (
                <Button
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      accountId: org.id,
                      expectedVersion: org.version,
                      action: org.linkedTeams.includes(teamId) ? 'unlink' : 'link',
                    })
                  }
                >
                  {org.linkedTeams.includes(teamId) ? '解除指派' : '指派團隊'}
                </Button>
              ) : org.linkedTeams.includes(teamId) ? (
                ' · 已指派'
              ) : null)}
          </li>
        ))}
      </ul>
      {!data.organizations.length && <p>尚無所屬組織。</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
