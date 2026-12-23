import { TeamVisibility } from './account-team-visibility.view'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accountDirectoryScope } from '../account-query-keys.model'
import {
  ownershipOptions,
  postAccountManagement,
} from '../ownership/account-management-queries.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { TeamSummary } from '../../../../../contexts/governance/contracts/organization-client.api'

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
        | { action: 'rename'; name: string; description: string; notifications: boolean }
        | {
            action: 'set-parent'
            parentTeamId: string | null
            teamId?: string
            review?: 'request' | 'approve' | 'reject' | 'cancel'
          }
        | { action: 'delete' },
    ) =>
      postAccountManagement('manage-teams', {
        ...fields,
        accountId,
        teamId: 'teamId' in fields ? fields.teamId : team.id,
        expectedVersion: owner.data?.version ?? team.maintainerVersion,
      }),
    onSettled: () => refreshFamilies(client, [query.queryKey, accountDirectoryScope(subject)]),
  })
  if (owner.isError) return <p role="alert">{failureText(owner.error)}</p>
  if (!owner.data && !team.maintainerVersion)
    return <p>{owner.isPending ? m.loading_permissions() : m.org_management_required()}</p>
  const organization = accountId.startsWith('organization:')
  const candidates =
    team.candidates?.filter((c) => !teams.some((t) => t.id === c.id && t.maintainerVersion)) ?? []
  return (
    <>
      {organization && (
        <TeamVisibility
          nested={!!team.parentTeamId || teams.some((t) => t.parentTeamId === team.id)}
          subject={subject}
          team={team}
        />
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const fields = new FormData(e.currentTarget)
          change.mutate({
            action: 'rename',
            notifications: fields.has('notifications'),
            description: formText(fields.get('description')),
            name: formText(fields.get('name')).trim(),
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
        <label>
          <input
            type="checkbox"
            name="notifications"
            key={String(team.notifications)}
            defaultChecked={team.notifications !== false}
          />{' '}
          {m.team_notify()}
        </label>
        <Button type="submit" disabled={change.isPending}>
          {m.save_name()}
        </Button>
      </form>
      {organization &&
        team.reviews?.map((r) => (
          <div key={r.child}>
            <p>
              {r.parentName} → {r.childName}
            </p>
            {(r.cancel ? (['cancel'] as const) : (['approve', 'reject'] as const)).map((review) => (
              <Button
                key={review}
                disabled={change.isPending}
                onClick={() =>
                  change.mutate({
                    action: 'set-parent',
                    review,
                    teamId: r.child,
                    parentTeamId: r.parent,
                  })
                }
              >
                {review === 'approve'
                  ? m.team_accept()
                  : review === 'reject'
                    ? m.team_decline()
                    : m.team_cancel_request()}
              </Button>
            ))}
          </div>
        ))}
      {organization && !owner.data && candidates.length > 0 && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget, event.nativeEvent.submitter)
            const other = formText(data.get('other'))
            const child = data.get('direction') === 'child'
            change.mutate({
              action: 'set-parent',
              review: 'request',
              teamId: child ? other : team.id,
              parentTeamId: child ? team.id : other,
            })
          }}
        >
          <NativeSelect name="other" required>
            {candidates.map((c) => (
              <NativeSelectOption key={c.id} value={c.id}>
                {c.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <p>{m.team_request_policy()}</p>
          <Button type="submit" name="direction" value="parent" disabled={change.isPending}>
            {m.team_ask_parent()}
          </Button>
          <Button type="submit" name="direction" value="child" disabled={change.isPending}>
            {m.team_ask_child()}
          </Button>
        </form>
      )}
      {organization &&
        (owner.data || team.maintainerVersion) &&
        (team.visible || team.parentTeamId) && (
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
                  .filter(
                    (t) =>
                      t.visible &&
                      t.ownerAccountId === accountId &&
                      t.id !== team.id &&
                      (owner.data || t.maintainerVersion),
                  )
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
      {(owner.data ||
        (team.maintainerVersion && !teams.some((t) => t.parentTeamId === team.id))) && (
        <details>
          <summary>{m.delete_team()}</summary>
          <p role="alert">{m.team_delete_cascade()}</p>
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
