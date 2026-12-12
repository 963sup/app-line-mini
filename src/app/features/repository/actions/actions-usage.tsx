import { Button } from '@/shadcn/components/ui/button'
import { useQuery } from '@tanstack/react-query'
import { readActionsUsage } from '../../../../routes/functions/repository/actions/read-actions-usage.functions'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryKeys } from '../query-keys'

export function ActionsUsage({
  subject,
  ownerId,
  repositoryId,
}: {
  subject: string
  ownerId: string
  repositoryId: string
}) {
  const query = useQuery({
    queryKey: [...repositoryKeys.actions(subject, ownerId), repositoryId, 'usage-week'],
    queryFn: async ({ signal }) => {
      const result = await readActionsUsage({ data: { subject, repositoryId }, signal })
      if (result.status === 'no-workflows') return null
      if (result.status !== 'ok') throw result
      return result.count
    },
  })
  if (query.isPending) return <p role="status">載入執行用量…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (query.data === null) return <p>目前沒有開放的業務工作流程。</p>
  return <p>最近 7 天觸發的業務工作流程執行紀錄：{query.data} 筆</p>
}
