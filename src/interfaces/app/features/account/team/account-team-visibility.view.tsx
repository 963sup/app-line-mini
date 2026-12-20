import { LabeledSwitch } from '@/interfaces/shadcn/components/ui/labeled-switch'
import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { accountDirectoryScope } from '../account-query-keys.model'
import {
  ownershipOptions,
  postAccountManagement,
} from '../ownership/account-management-queries.model'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { TeamSummary } from '../../../../../contexts/governance/contracts/organization-client.api'

export function TeamVisibility({
  subject,
  team,
  nested,
}: {
  nested?: boolean
  subject: string
  team: TeamSummary
}) {
  const accountId = team.ownerAccountId
  const client = useQueryClient()
  const options = ownershipOptions(subject, accountId)
  const owner = useQuery(options)
  const change = useMutation({
    mutationFn: ({ visible, expectedVersion }: { visible: boolean; expectedVersion: number }) =>
      postAccountManagement('manage-teams', {
        action: 'visibility',
        accountId,
        teamId: team.id,
        visible,
        expectedVersion,
      }),
    onSettled: () => refreshFamilies(client, [options.queryKey, accountDirectoryScope(subject)]),
  })
  const version = owner.data?.version ?? team.maintainerVersion
  if (!version || (accountId.startsWith('enterprise:') && team.visible)) return null
  return (
    <>
      <LabeledSwitch
        label={m.team_visibility()}
        checked={team.visible === true}
        disabled={!!(nested && team.visible) || change.isPending || owner.isFetching}
        onChange={(visible) => change.mutate({ visible, expectedVersion: version })}
        onLabel="Visible"
        offLabel="Secret"
        description={nested ? m.nested_visible() : m.team_visibility_hint()}
      />
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
