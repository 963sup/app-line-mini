import { failureText } from '../../../integrations/http/failure-text'
import type { ReactNode } from 'react'
import { queryOptions, useQuery, useQueryClient, useMutation } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { run as read } from '../adapters/in/read-stars.functions'
import { run as set } from '../adapters/in/set-star.functions'
import type { StarredRepository } from '../application/ports/out/read-stars'
const keys = (subject: string) => ['repository.read-stars', subject] as const
function starOptions(subject: string, repositoryId?: string) {
  return queryOptions({
    queryKey: [...keys(subject), repositoryId ?? null],
    queryFn: async ({ signal }) => {
      const result = await read({
        data: repositoryId ? { subject, repositoryId } : { subject },
        signal,
      })
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
export function RepositoryStar({
  subject,
  repositoryId,
}: {
  subject: string
  repositoryId: string
}) {
  const client = useQueryClient()
  const query = useQuery(starOptions(subject, repositoryId))
  const change = useMutation({
    mutationFn: async (starred: boolean) => {
      const result = await set({ data: { subject, repositoryId, starred } })
      if (result.status !== 'ok') throw result
    },
    onSettled: () => client.invalidateQueries({ queryKey: keys(subject) }),
  })
  if (query.isPending) return <p role="status">載入星標…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!query.data.summary) return null
  const { starred, count } = query.data.summary
  return (
    <div>
      <Button
        variant="outline"
        aria-pressed={starred}
        disabled={change.isPending}
        onClick={() => change.mutate(!starred)}
      >
        {starred ? '取消星標' : '加星'} · {count}
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
export function ProfileStars({
  subject,
  renderLink,
}: {
  subject: string
  renderLink: (repo: StarredRepository) => ReactNode
}) {
  const query = useQuery(starOptions(subject))
  if (query.isPending) return <p role="status">載入星標…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}
        <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  return (
    <section aria-label="已加星的儲存庫">
      {query.data.repositories?.length ? (
        <ul>
          {query.data.repositories.map((r) => (
            <li key={r.id}>{renderLink(r)}</li>
          ))}
        </ul>
      ) : (
        <p>尚無可見的星標儲存庫。</p>
      )}
    </section>
  )
}
