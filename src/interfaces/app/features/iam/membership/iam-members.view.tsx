import { changeTeamMembership } from '../../../../../contexts/governance/adapters/inbound/functions/iam/membership/change-team-membership.functions'
import { changeOwnerEligibility } from '../../../../../contexts/governance/adapters/inbound/functions/iam/membership/change-owner-eligibility.functions'
import { membershipRequest } from './iam-membership-request.model'
import { run as addresses } from '../../../../../contexts/governance/adapters/inbound/functions/iam/addresses/list-addresses.functions'
import { requestOk } from '../../../../../infrastructure/http/request/http-json-client.browser'
import { LabeledSwitch } from '@/interfaces/shadcn/components/ui/labeled-switch'
import type { ComponentType, ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readMembers } from '../../../../../contexts/governance/adapters/inbound/functions/iam/membership/read-members.functions'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'

import { membersScope } from '../iam-query-keys.model'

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
      role,
      visible,
      version,
    }: {
      userId: string
      role?: 'member' | 'maintainer'
      visible?: boolean
      remove: boolean
      version: number
    }) {
      if (accountId.startsWith('organization:') && visible === undefined) {
        const result = await addresses({
          data: {
            subject,
            targets: [
              teamId
                ? { kind: 'Team', ownerId: accountId, id: teamId.slice(accountId.length + 1) }
                : { kind: 'Organization', id: accountId },
              { kind: 'User', id: inputUserId },
            ],
          },
        })
        if (result.status !== 'ok') throw new Response(null, { status: 403 })
        const named = membershipRequest(
          { accountId, teamId, userId: inputUserId, version, remove, role },
          result.addresses[0],
          result.addresses[1],
        )
        if (!named) throw { status: 'not-found' }
        await requestOk(named.path, {
          method: named.method,
          headers: { 'content-type': 'application/json', 'if-match': '"' + named.version + '"' },
          body: JSON.stringify(named.body),
        })
        return
      }
      const target = { accountId, userId: inputUserId, expectedVersion: version }
      const result = teamId
        ? await changeTeamMembership({
            data: remove
              ? { ...target, teamId, action: 'revoke' }
              : { ...target, teamId, action: 'grant', role },
          })
        : await changeOwnerEligibility({
            data:
              visible === undefined
                ? { ...target, action: remove ? 'remove-member' : 'add-member' }
                : { ...target, action: 'membership-visibility', visible },
          })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => setUserId(''),
    onSettled: () => client.invalidateQueries(),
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
      {data.membershipPublic !== undefined && (
        <LabeledSwitch
          description={m.membership_hint()}
          label={m.membership_public()}
          checked={data.membershipPublic}
          disabled={change.isPending}
          onChange={(visible) =>
            change.mutate({ userId: subject, remove: false, visible, version: data.version })
          }
          onLabel={m.visibility_public()}
          offLabel={m.visibility_private()}
        />
      )}
      {data.inheritedMembers?.length ? (
        <section>
          <h3>{m.inherited_team_members()}</h3>
          <ul>
            {data.inheritedMembers.map(({ uid, sources }) => (
              <li key={uid}>
                {renderIdentity(uid)} · {sources.join('、')}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {data.members.length ? (
        <ul className="grid gap-2">
          {data.members.map((id) => (
            <li key={id} className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-all">{renderIdentity(id)}</span>
              {data.maintainers &&
                (data.canAssignRole ? (
                  <NativeSelect
                    aria-label={m.team_maintainer() + ' ' + id}
                    disabled={change.isPending}
                    value={data.maintainers.includes(id) ? 'maintainer' : 'member'}
                    onChange={(event) =>
                      change.mutate({
                        userId: id,
                        remove: false,
                        role: event.currentTarget.value === 'maintainer' ? 'maintainer' : 'member',
                        version: data.version,
                      })
                    }
                  >
                    <NativeSelectOption value="member">{m.team_member()}</NativeSelectOption>
                    <NativeSelectOption value="maintainer">
                      {m.team_maintainer()}
                    </NativeSelectOption>
                  </NativeSelect>
                ) : (
                  <span>
                    {data.maintainers.includes(id) ? m.team_maintainer() : m.team_member()}
                  </span>
                ))}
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
