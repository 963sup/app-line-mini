import { Button } from '@/shadcn/components/ui/button'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { run as readSubscription } from '../../../../routes/functions/notification/subscription/read-subscription.functions'
import { run as setSubscription } from '../../../../routes/functions/notification/subscription/set-subscription.functions'
import { notificationScope, repositoryWatchKey } from '../query-keys'
import { failureText } from '@/app/feedback/failure-text'
export function RepositoryWatch(scope: { subject: string; repositoryId: string }) {
  const client = useQueryClient()
  const key = repositoryWatchKey(scope)
  const query = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const result = await readSubscription({ data: scope, signal })
      if (result.status !== 'ok') throw result
      return result
    },
  })
  const change = useMutation({
    mutationFn: async (watching: boolean) => {
      const result = await setSubscription({ data: { ...scope, watching } })
      if (result.status !== 'ok') throw result
    },
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: key }),
        client.invalidateQueries({ queryKey: notificationScope(scope.subject) }),
      ]),
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!query.data) return null
  const { watching, recent } = query.data
  return (
    <div>
      <Button
        variant="outline"
        aria-pressed={watching}
        disabled={change.isPending}
        onClick={() => change.mutate(!watching)}
      >
        {watching ? '取消關注' : '關注 Issue 關閉活動'}
      </Button>
      {watching && (
        <details>
          <summary>關注後最近的關閉活動</summary>
          {recent.length ? (
            <ul>
              {recent.map((event) => (
                <li key={event.id}>Issue #{event.number}</li>
              ))}
            </ul>
          ) : (
            <p>尚無關閉活動。</p>
          )}
        </details>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
