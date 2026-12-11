import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { accountDirectoryScope } from '../directory/account-directory'
import { ownershipOptions, postAccountManagement } from '../ownership/account-management-queries'
import { failureText } from '@/app/feedback/failure-text'
import type { TeamSummary } from '../../../../contexts/account/contracts/client'
export function TeamSettings({
  subject,
  team,
  teams,
}: {
  subject: string
  teams: TeamSummary[]
  team: TeamSummary
}) {
  const accountId = team.ownerAccountId,
    query = ownershipOptions(subject, accountId),
    owner = useQuery(query),
    client = useQueryClient()
  const change = useMutation({
    mutationFn: (
      fields:
        | { action: 'rename'; name: string }
        | { action: 'set-parent'; parentTeamId: string | null }
        | { action: 'delete' },
    ) =>
      postAccountManagement('manage-teams', {
        ...fields,
        accountId,
        teamId: team.id,
        expectedVersion: owner.data?.version,
      }),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: query.queryKey }),
        client.invalidateQueries({ queryKey: accountDirectoryScope(subject) }),
      ]),
  })
  if (owner.isError) return <p role="alert">{failureText(owner.error)}</p>
  if (!owner.data) return <p>{owner.isPending ? '載入權限中…' : '需要組織管理權限。'}</p>
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          change.mutate({
            action: 'rename',
            name: String(new FormData(e.currentTarget).get('name')).trim(),
          })
        }}
      >
        <label>
          團隊名稱
          <Input key={team.name} defaultValue={team.name} name="name" required maxLength={120} />
        </label>
        <Button type="submit" disabled={change.isPending}>
          儲存名稱
        </Button>
      </form>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const id = new FormData(event.currentTarget).get('parent')
          change.mutate({ action: 'set-parent', parentTeamId: id ? String(id) : null })
        }}
      >
        <label>
          Parent team
          <NativeSelect
            key={team.parentTeamId ?? ''}
            name="parent"
            defaultValue={team.parentTeamId ?? ''}
          >
            <NativeSelectOption value="">無父團隊</NativeSelectOption>
            {teams
              .filter((t) => t.ownerAccountId === accountId && t.id !== team.id)
              .map((t) => (
                <NativeSelectOption key={t.id} value={t.id}>
                  {t.name}
                </NativeSelectOption>
              ))}
          </NativeSelect>
        </label>
        <Button type="submit" disabled={change.isPending}>
          儲存父團隊
        </Button>
      </form>
      <details>
        <summary>刪除團隊</summary>
        <Button
          variant="outline"
          disabled={change.isPending}
          onClick={() => change.mutate({ action: 'delete' })}
        >
          確認刪除團隊
        </Button>
      </details>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </>
  )
}
