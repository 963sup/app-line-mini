import { failureText } from '../../../integrations/http/failure-text'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { run } from '../adapters/in/manage-repository-links.functions'
import { projectListOptions } from './project-queries'

export function RepositoryProjectLinks({
  ownerId,
  repositoryId,
  subject,
  canEdit,
  renderLink,
}: {
  ownerId: string
  repositoryId: string
  subject: string
  canEdit: boolean
  renderLink: (number: number, title: string) => ReactNode
}) {
  const options = projectListOptions(subject, ownerId)
  const query = useQuery(options)
  const client = useQueryClient()
  const [selection, setSelection] = useState('')
  const change = useMutation({
    mutationFn: async (command: { action: 'link' | 'unlink'; projectId: string }) => {
      const result = await run({ data: { subject, repositoryId, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setSelection('')
      await client.invalidateQueries({ queryKey: options.queryKey })
    },
  })
  if (query.isPending) return <p role="status">載入專案中…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  const linked = query.data.projects.filter((p) =>
    p.repositories.some((r) => r.id === repositoryId),
  )
  const available = query.data.projects.filter(
    (p) => !p.repositories.some((r) => r.id === repositoryId),
  )
  const manage = canEdit && (subject === ownerId || query.data.canCreate === true)
  return (
    <section aria-label="專案連結" className="grid gap-3">
      <h2>Projects</h2>
      {linked.length ? (
        <ul>
          {linked.map((p) => (
            <li key={p.id}>
              {renderLink(p.number, p.title)}{' '}
              {manage && (
                <Button
                  disabled={change.isPending}
                  onClick={() => change.mutate({ action: 'unlink', projectId: p.id })}
                >
                  解除連結
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>尚無可見的專案連結。</p>
      )}
      {manage && (
        <details>
          <summary className="w-fit cursor-pointer rounded-md border px-3 py-2">
            Link a project
          </summary>
          {available.length > 0 ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (selection) change.mutate({ action: 'link', projectId: selection })
              }}
            >
              <label>
                可連結的專案
                <select
                  required
                  value={selection}
                  onChange={(event) => setSelection(event.target.value)}
                >
                  <option value="">選擇專案</option>
                  {available.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
              <Button type="submit" disabled={!selection || change.isPending}>
                連結專案
              </Button>
            </form>
          ) : (
            <p>目前沒有可連結的專案。</p>
          )}
        </details>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
