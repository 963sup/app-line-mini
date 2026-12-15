import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { run } from '../../../../routes/functions/account/governance/read-governance.functions'
import { failureText } from '@/app/feedback/failure-text'
import { accountDirectoryScope, accountManagementScope } from '../query-keys'

export function AccountGovernance({
  subject,
  accountId,
  view,
  teamId,
  renderOrganization,
  renderIdentity,
}: {
  subject: string
  accountId: string
  view: 'owners' | 'organizations' | 'organization-owners'
  renderIdentity?: (id: string) => ReactNode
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
  if (query.isPending) return <p role="status">{m.loading_governance_data()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const data = query.data
  if (data.status !== 'ok') return <p>{m.account_management_required()}</p>
  if (view !== 'organizations') {
    const owners =
      view === 'organization-owners' && data.kind === 'Organization'
        ? data.organizationOwners
        : data.owners
    if (!owners.length) return <p>{m.no_members()}</p>
    return (
      <ul>
        {owners.map((id) => (
          <li key={id}>{renderIdentity?.(id) ?? id}</li>
        ))}
      </ul>
    )
  }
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
                  {org.linkedTeams.includes(teamId) ? m.unassign() : m.assign_team()}
                </Button>
              ) : org.linkedTeams.includes(teamId) ? (
                m.assigned_suffix()
              ) : null)}
          </li>
        ))}
      </ul>
      {!data.organizations.length && <p>{m.no_affiliated_organizations()}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
