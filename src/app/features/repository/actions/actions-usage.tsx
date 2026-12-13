import * as m from '@/app/i18n/generated/messages.js'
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
  if (query.isPending) return <p role="status">{m.loading_usage()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (query.data === null) return <p>{m.no_available_workflows()}</p>
  return (
    <p>
      {m.workflow_runs_last_week()}
      {m.record_count({ count: query.data })}
    </p>
  )
}
