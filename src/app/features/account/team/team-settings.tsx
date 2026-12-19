import { TeamVisibility } from './team-visibility'
import { refreshFamilies } from '../../../query/refresh'
import { formText } from '@/shadcn/lib/form-text'
import * as m from '@/app/i18n/generated/messages.js'
import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accountDirectoryScope } from '../query-keys'
import { ownershipOptions, postAccountManagement } from '../ownership/account-management-queries'
import { failureText } from '@/app/feedback/failure-text'
import type { TeamSummary } from '../../../../contexts/governance/organization/contracts/client'

export function TeamSettings({
  subject,
  team,
  teams,
}: {
  subject: string
  teams: Array<TeamSummary>
  team: TeamSummary
}) {
  const accountId = team.ownerAccountId,
    query = ownershipOptions(subject, accountId),
    owner = useQuery(query),
    client = useQueryClient()
  const change = useMutation({
    mutationFn: (
      fields:
        | { action: 'rename'; name: string; description: string }
        | { action: 'set-parent'; parentTeamId: string | null }
        | { action: 'delete' },
    ) =>
      postAccountManagement('manage-teams', {
        ...fields,
        accountId,
        teamId: team.id,
        expectedVersion: owner.data?.version ?? team.maintainerVersion,
      }),
    onSettled: () => refreshFamilies(client, [query.queryKey, accountDirectoryScope(subject)]),
  })
  if (owner.isError) return <p role="alert">{failureText(owner.error)}</p>
  if (!owner.data && !team.maintainerVersion)
    return <p>{owner.isPending ? m.loading_permissions() : m.org_management_required()}</p>
  return (
    <>
      <TeamVisibility
        nested={!!team.parentTeamId || teams.some((t) => t.parentTeamId === team.id)}
        subject={subject}
        team={team}
      />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          change.mutate({
            action: 'rename',
            description: formText(new FormData(e.currentTarget).get('description')),
            name: formText(new FormData(e.currentTarget).get('name')).trim(),
          })
        }}
      >
        <label>
          {m.team_name()}
          <Input key={team.name} defaultValue={team.name} name="name" required maxLength={120} />
        </label>
        <label>
          {m.team_description()}
          <Input
            name="description"
            key={team.description ?? ''}
            defaultValue={team.description ?? ''}
            maxLength={512}
          />
        </label>
        <Button type="submit" disabled={change.isPending}>
          {m.save_name()}
        </Button>
      </form>
      {owner.data && (team.visible || team.parentTeamId) && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const id = new FormData(event.currentTarget).get('parent')
            change.mutate({ action: 'set-parent', parentTeamId: formText(id) || null })
          }}
        >
          <label>
            {m.parent_team()}
            <NativeSelect
              key={team.parentTeamId ?? ''}
              name="parent"
              defaultValue={team.parentTeamId ?? ''}
            >
              <NativeSelectOption value="">{m.no_parent_team()}</NativeSelectOption>
              {teams
                .filter((t) => t.visible && t.ownerAccountId === accountId && t.id !== team.id)
                .map((t) => (
                  <NativeSelectOption key={t.id} value={t.id}>
                    {t.name}
                  </NativeSelectOption>
                ))}
            </NativeSelect>
          </label>
          <Button type="submit" disabled={change.isPending}>
            {m.save_parent_team()}
          </Button>
        </form>
      )}
      {owner.data && (
        <details>
          <summary>{m.delete_team()}</summary>
          <Button
            variant="outline"
            disabled={change.isPending}
            onClick={() => change.mutate({ action: 'delete' })}
          >
            {m.confirm_delete_team()}
          </Button>
        </details>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
