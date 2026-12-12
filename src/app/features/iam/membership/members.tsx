import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readMembers } from '../../../../routes/functions/iam/membership/read-members.functions'
import { failureText } from '@/app/feedback/failure-text'

import { membersScope } from '../query-keys'

/** Renders scoped membership operations with the shared form controls. */
export function Members({
  subject,
  accountId,
  teamId,
  teamsOnly = false,
}: {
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
      userId,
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
        body: JSON.stringify({ accountId, teamId, action, userId, expectedVersion: version }),
      })
      if (!response.ok) throw response
    },
    onSuccess: () => setUserId(''),
    onSettled: () => client.invalidateQueries({ queryKey: scope }),
  })
  if (roster.isPending) return <p role="status">載入成員中…</p>
  if (roster.isError) return <p role="alert">{failureText(roster.error)}</p>
  const data = roster.data
  if (teamsOnly && data.status === 'forbidden') return null
  if (data.status !== 'ok') return <p role="alert">{data.status}</p>
  const update = (userId: string, remove: boolean) =>
    change.mutate({ userId, remove, version: data.version })

  if (teamsOnly)
    return data.teams.length ? (
      <section aria-label="Team members" className="grid gap-2 border-t pt-3">
        <label>
          管理團隊成員
          <NativeSelect
            value={selectedTeam}
            onChange={(event) => setSelectedTeam(event.target.value)}
          >
            <NativeSelectOption value="">選擇團隊</NativeSelectOption>
            {data.teams.map((team) => (
              <NativeSelectOption key={team.id} value={team.id}>
                {team.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        {selectedTeam && data.teams.some(({ id }) => id === selectedTeam) && (
          <Members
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
              <span className="break-all">{id}</span>
              {!data.readOnly && (
                <Button type="button" disabled={change.isPending} onClick={() => update(id, true)}>
                  移除成員
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>尚無成員。</p>
      )}
      {!data.readOnly && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (userId.trim() && !change.isPending) update(userId.trim(), false)
          }}
        >
          <label className="grid gap-1">
            使用者 ID
            <Input
              required
              maxLength={512}
              value={userId}
              onChange={(event) => setUserId(event.target.value)}
            />
          </label>
          <Button type="submit" disabled={change.isPending}>
            新增成員
          </Button>
        </form>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
