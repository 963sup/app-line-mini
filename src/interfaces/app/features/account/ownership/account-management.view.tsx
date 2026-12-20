import { EnterpriseOrganizations } from './account-enterprise-admission.view'
import { LabeledSwitch } from '@/interfaces/shadcn/components/ui/labeled-switch'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { UsernameSettings } from '../username/account-username-settings.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { TeamSummary } from '../../../../../contexts/governance/contracts/organization-client.api'

import { accountDirectoryScope, accountManagementScope } from '../account-query-keys.model'
import { ownershipOptions, postAccountManagement } from './account-management-queries.model'

/** Composes account settings with registry controls and shared panel styling. */
export function AccountManagement({
  renderUsername,
  panel,
  teamCreationVersion,
  membersCanCreateTeams,
  accountId,
  subject,
  kind,
  name,
  teams,
  onAccountChanged,
}: {
  renderUsername?: (username: string) => ReactNode
  teamCreationVersion?: number
  membersCanCreateTeams?: boolean
  panel: 'teams' | 'settings'
  accountId: string
  subject: string
  kind: 'Organization' | 'Enterprise'
  name: string
  teams: ReadonlyArray<TeamSummary>
  onAccountChanged: () => Promise<void>
}) {
  const client = useQueryClient()
  const [visibleTeam, setVisibleTeam] = useState(false)
  const queryKey = accountManagementScope(subject, accountId)
  const account = useQuery(ownershipOptions(subject, accountId))
  const change = useMutation({
    mutationFn: ({
      name: inputName,
      description,
      visible,
      parentTeamId,
      teamId,
      expectedVersion,
    }: {
      name: string
      description?: string
      visible?: boolean
      parentTeamId?: string
      teamId?: string
      expectedVersion: number
    }) =>
      teamId
        ? postAccountManagement('manage-teams', {
            action: 'create',
            description,
            visible,
            accountId,
            name: inputName,
            teamId,
            parentTeamId,
            expectedVersion,
          })
        : postAccountManagement('manage-owners', {
            action: 'rename',
            accountId,
            name: inputName,
            expectedVersion,
          }),
    onSettled: () =>
      Promise.all([
        refreshFamilies(client, [queryKey, accountDirectoryScope(subject)]),
        onAccountChanged(),
      ]),
  })
  const visibility = useMutation({
    mutationFn: ({ visible, expectedVersion }: { visible: boolean; expectedVersion: number }) =>
      postAccountManagement('manage-owners', {
        action: 'visibility',
        accountId,
        expectedVersion,
        visible,
      }),
    onSettled: () => refreshFamilies(client, [queryKey]),
  })
  const policy = useMutation({
    mutationFn: (enabled: boolean) =>
      postAccountManagement('manage-teams', {
        accountId,
        action: 'creation-policy',
        expectedVersion: teamCreationVersion,
        membersCanCreateTeams: enabled,
      }),
    onSettled: () => refreshFamilies(client, [queryKey, accountDirectoryScope(subject)]),
  })
  if (account.isError) return <p role="alert">{failureText(account.error)}</p>
  if (account.isPending) return <p role="status">{m.loading_governance_data()}</p>
  const inspected =
    account.data ??
    (kind === 'Organization' && panel === 'teams' && membersCanCreateTeams && teamCreationVersion
      ? { version: teamCreationVersion, visible: undefined }
      : null)
  if (!inspected) return panel === 'settings' ? <p>{m.account_management_required()}</p> : null
  const version = inspected.version
  const organization = kind === 'Organization'
  function submit(event: SubmitEvent<HTMLFormElement>, createTeam: boolean) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const currentName = formText(fields.get('name')).trim()
    if (!currentName || change.isPending || !version) return
    const parentTeamId = formText(fields.get('parentTeamId')) || undefined
    change.mutate(
      {
        name: currentName,
        description: formText(fields.get('description')),
        visible: !organization || fields.get('visibility') === 'visible',
        parentTeamId,
        expectedVersion: version,
        teamId: createTeam ? accountId + '/' + crypto.randomUUID() : undefined,
      },
      {
        onSuccess: () => {
          if (createTeam) {
            form.reset()
            setVisibleTeam(false)
          }
        },
      },
    )
  }

  return (
    <>
      {panel === 'teams' ? (
        <details className="ui-panel-spacious">
          <summary className="cursor-pointer font-medium">
            {organization ? m.create_org_team() : m.create_enterprise_team()}
          </summary>
          <form className="mt-3 grid max-w-sm gap-3" onSubmit={(event) => submit(event, true)}>
            <label className="grid gap-1">
              {m.team_name()}
              <Input name="name" required maxLength={120} />
            </label>
            <label>
              {m.team_description()}
              <Input name="description" maxLength={512} />
            </label>
            {organization && (
              <label>
                {m.team_visibility()}
                <NativeSelect
                  name="visibility"
                  value={visibleTeam ? 'visible' : 'secret'}
                  onChange={(event) => setVisibleTeam(event.currentTarget.value === 'visible')}
                >
                  <NativeSelectOption value="secret">Secret</NativeSelectOption>
                  <NativeSelectOption value="visible">Visible</NativeSelectOption>
                </NativeSelect>
              </label>
            )}
            {organization &&
              visibleTeam &&
              teams.some(
                (team) =>
                  team.visible &&
                  team.ownerAccountId === accountId &&
                  (account.data || team.maintainerVersion),
              ) && (
                <label className="grid gap-1">
                  {m.parent_team()} · {m.nested_visible()}
                  <NativeSelect name="parentTeamId">
                    <NativeSelectOption value="">{m.none()}</NativeSelectOption>
                    {teams
                      .filter(
                        (team) =>
                          team.visible &&
                          team.ownerAccountId === accountId &&
                          (account.data || team.maintainerVersion),
                      )
                      .map((team) => (
                        <NativeSelectOption key={team.id} value={team.id}>
                          {team.name}
                        </NativeSelectOption>
                      ))}
                  </NativeSelect>
                </label>
              )}
            <Button type="submit" disabled={change.isPending}>
              {m.create_team()}
            </Button>
          </form>
        </details>
      ) : (
        <div className="ui-panel-spacious">
          {organization && teamCreationVersion && (
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={membersCanCreateTeams !== false}
                disabled={policy.isPending || account.isFetching}
                onChange={(e) => policy.mutate(e.target.checked)}
              />
              {m.allow_team_creation()}
            </label>
          )}
          {policy.isError && <p role="alert">{failureText(policy.error)}</p>}
          <LabeledSwitch
            label={organization ? m.organization_visibility() : m.enterprise_visibility()}
            checked={inspected.visible === true}
            disabled={visibility.isPending || change.isPending || account.isFetching}
            onLabel={m.visibility_public()}
            offLabel={m.visibility_private()}
            description={m.public_summary_notice()}
            onChange={(visible) =>
              visibility.mutate({ visible, expectedVersion: inspected.version })
            }
          />
          {visibility.isError && <p role="alert">{failureText(visibility.error)}</p>}
          <form
            key={name}
            className="mt-3 grid max-w-sm gap-3"
            onSubmit={(event) => submit(event, false)}
          >
            <label className="grid gap-1">
              {m.name()}
              <Input name="name" defaultValue={name} required maxLength={120} />
            </label>
            <Button type="submit" disabled={change.isPending || visibility.isPending}>
              {m.save_name()}
            </Button>
          </form>
        </div>
      )}
      {organization && panel === 'settings' && account.data && (
        <EnterpriseOrganizations
          key={accountId}
          accountId={accountId}
          subject={subject}
          refresh={onAccountChanged}
        />
      )}
      {organization && panel === 'settings' && (
        <UsernameSettings
          renderUsername={renderUsername}
          subject={subject}
          organizationId={accountId}
        />
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
