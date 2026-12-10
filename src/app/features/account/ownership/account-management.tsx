import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { FormEvent } from 'react'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import type { TeamSummary } from '../../../../contexts/account/contracts/client'
import { accountDirectoryScope } from '../directory/account-directory'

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

import { accountManagementScope } from '../query-keys'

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
      return (await response.json()).ownership as { version: number }
    },
  }
}
export function AccountManagement({
  panel,
  accountId,
  subject,
  kind,
  name,
  teams,
  onAccountChanged,
}: {
  panel: 'teams' | 'settings'
  accountId: string
  subject: string
  kind: 'Organization' | 'Enterprise'
  name: string
  teams: readonly TeamSummary[]
  onAccountChanged: () => Promise<void>
}) {
  const client = useQueryClient()
  const queryKey = accountManagementScope(subject, accountId)
  const account = useQuery(ownershipOptions(subject, accountId))
  const change = useMutation({
    mutationFn: ({
      name,
      parentTeamId,
      teamId,
      expectedVersion,
    }: {
      name: string
      parentTeamId?: string
      teamId?: string
      expectedVersion: number
    }) =>
      teamId
        ? postAccountManagement('manage-teams', {
            action: 'create',
            accountId,
            name,
            teamId,
            parentTeamId,
            expectedVersion,
          })
        : postAccountManagement('manage-owners', {
            action: 'rename',
            accountId,
            name,
            expectedVersion,
          }),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: accountDirectoryScope(subject) }),
        onAccountChanged(),
      ]),
  })
  if (account.isError) return <p role="alert">{failureText(account.error)}</p>
  if (!account.data) return null

  const organization = kind === 'Organization'
  function submit(event: FormEvent<HTMLFormElement>, createTeam: boolean) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const name = String(fields.get('name') ?? '').trim()
    if (!name || change.isPending || !account.data) return
    const parentTeamId = String(fields.get('parentTeamId') ?? '') || undefined
    change.mutate(
      {
        name,
        parentTeamId,
        expectedVersion: account.data.version,
        teamId: createTeam ? accountId + '/' + crypto.randomUUID() : undefined,
      },
      {
        onSuccess: () => {
          if (createTeam) form.reset()
        },
      },
    )
  }

  return (
    <>
      {panel === 'teams' ? (
        <details className="rounded-lg border p-4">
          <summary className="cursor-pointer font-medium">
            {organization ? '建立組織團隊' : '建立企業團隊'}
          </summary>
          <form className="mt-3 grid max-w-sm gap-3" onSubmit={(event) => submit(event, true)}>
            <label className="grid gap-1">
              團隊名稱
              <Input name="name" required maxLength={120} />
            </label>
            {organization && teams.some((team) => team.ownerAccountId === accountId) && (
              <label className="grid gap-1">
                上層團隊
                <NativeSelect name="parentTeamId" className="rounded-md border bg-background p-2">
                  <NativeSelectOption value="">無</NativeSelectOption>
                  {teams
                    .filter((team) => team.ownerAccountId === accountId)
                    .map((team) => (
                      <NativeSelectOption key={team.id} value={team.id}>
                        {team.name}
                      </NativeSelectOption>
                    ))}
                </NativeSelect>
              </label>
            )}
            <Button type="submit" disabled={change.isPending}>
              建立團隊
            </Button>
          </form>
        </details>
      ) : (
        <div className="rounded-lg border p-4">
          <form
            key={name}
            className="mt-3 grid max-w-sm gap-3"
            onSubmit={(event) => submit(event, false)}
          >
            <label className="grid gap-1">
              名稱
              <Input name="name" defaultValue={name} required maxLength={120} />
            </label>
            <Button type="submit" disabled={change.isPending}>
              儲存名稱
            </Button>
          </form>
        </div>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
