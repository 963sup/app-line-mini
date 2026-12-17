import { refreshFamilies } from '../../../query/refresh'
import type { ComponentType, ReactNode } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readMembers } from '../../../../routes/functions/iam/membership/read-members.functions'
import { failureText } from '@/app/feedback/failure-text'

import { membersScope } from '../query-keys'

/** Renders scoped membership operations with the shared form controls. */
export function Members({
  PersonPicker,
  renderIdentity,
  subject,
  accountId,
  teamId,
  teamsOnly = false,
}: {
  renderIdentity: (id: string) => ReactNode
  PersonPicker: ComponentType<{
    subject: string
    label: string
    onSelect: (value: string) => void
    disabled: boolean
    value: string
  }>
  subject: string
  accountId: string
  teamsOnly?: boolean
  teamId?: string
}) {
  const [userId, setUserId] = useState('')
  const [selectedTeam, setSelectedTeam] = useState('')
  const client = useQueryClient()
  const scope = membersScope(subject, accountId)
  const roster = useQuery({
    queryKey: [...scope, teamId ?? null],
    queryFn: () => readMembers({ data: { accountId, teamId } }),
  })
  const change = useMutation({
    async mutationFn({
      userId: inputUserId,
      remove,
      version,
    }: {
      userId: string
      remove: boolean
      version: number
    }) {
      const endpoint = teamId ? 'change-team-membership' : 'change-owner-eligibility'
      const action = teamId
        ? remove
          ? 'revoke'
          : 'grant'
        : remove
          ? 'remove-member'
          : 'add-member'
      const response = await fetch('/api/iam/' + endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          accountId,
          teamId,
          action,
          userId: inputUserId,
          expectedVersion: version,
        }),
      })
      if (!response.ok) throw response
    },
    onSuccess: () => setUserId(''),
    onSettled: () => refreshFamilies(client, [scope]),
  })
  if (roster.isPending) return <p role="status">{m.loading_members()}</p>
  if (roster.isError) return <p role="alert">{failureText(roster.error)}</p>
  const data = roster.data
  if (teamsOnly && data.status === 'forbidden') return null
  if (data.status !== 'ok')
    return (
      <p role="alert">
        {data.status === 'forbidden' ? m.account_management_required() : m.account_unavailable()}
      </p>
    )
  const update = (inputUserId: string, remove: boolean) =>
    change.mutate({ userId: inputUserId, remove, version: data.version })

  if (teamsOnly)
    return data.teams.length ? (
      <section aria-label="Team members" className="grid gap-2 border-t pt-3">
        <label>
          {m.manage_team_members()}
          <NativeSelect
            value={selectedTeam}
            onChange={(event) => setSelectedTeam(event.target.value)}
          >
            <NativeSelectOption value="">{m.select_team()}</NativeSelectOption>
            {data.teams.map((team) => (
              <NativeSelectOption key={team.id} value={team.id}>
                {team.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        {selectedTeam && data.teams.some(({ id }) => id === selectedTeam) && (
          <Members
            renderIdentity={renderIdentity}
            PersonPicker={PersonPicker}
            key={selectedTeam}
            subject={subject}
            accountId={accountId}
            teamId={selectedTeam}
          />
        )}
      </section>
    ) : null
  return (
    <div className="grid gap-3 text-sm">
      {data.members.length ? (
        <ul className="grid gap-2">
          {data.members.map((id) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all">{renderIdentity(id)}</span>
              {!data.readOnly && (
                <Button type="button" disabled={change.isPending} onClick={() => update(id, true)}>
                  {m.remove_member()}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.no_members()}</p>
      )}
      {!data.readOnly && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (userId.trim() && !change.isPending) update(userId.trim(), false)
          }}
        >
          <PersonPicker
            subject={subject}
            label={m.find_member()}
            onSelect={setUserId}
            disabled={change.isPending}
            value={userId}
          />
          <Button type="submit" disabled={!userId || change.isPending}>
            {m.add_member()}
          </Button>
        </form>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
