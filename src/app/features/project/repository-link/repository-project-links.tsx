import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Input } from '../../../../shadcn/components/ui/input'
import { Button } from '../../../../shadcn/components/ui/button'
import { changeProjectRepositoryLink } from './change-project-repository-link'
import { projectListOptions } from '../project/project-queries'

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
  const [search, setSearch] = useState('')
  const change = useMutation({
    mutationFn: (command: { action: 'link' | 'unlink'; projectId: string }) =>
      changeProjectRepositoryLink({ subject, repositoryId, ...command }),
    onSuccess: async () => {
      setSelection('')
      await client.invalidateQueries({ queryKey: options.queryKey })
    },
  })
  if (query.isPending) return <p role="status">載入專案中…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const linked = query.data.projects.filter((p) =>
    p.repositories.some((r) => r.id === repositoryId),
  )
  const available = query.data.projects.filter(
    (p) => !p.repositories.some((r) => r.id === repositoryId),
  )
  const shown = linked.filter((p) =>
    p.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  const manage = canEdit && (subject === ownerId || query.data.canCreate === true)
  return (
    <section aria-label="專案連結" className="grid gap-3">
      <h2 className="text-lg font-semibold">Projects</h2>
      <Input
        aria-label="搜尋已連結的專案"
        placeholder="搜尋專案名稱"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.length ? (
        <ul className="divide-y border-y">
          {shown.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              {renderLink(p.number, p.title)}{' '}
              {manage && (
                <Button
                  size="sm"
                  variant="outline"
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
        <p className="py-3 text-sm text-muted-foreground">
          {linked.length ? '沒有符合搜尋的專案。' : '尚無可見的專案連結。'}
        </p>
      )}
      {manage && (
        <details>
          <summary className="w-fit cursor-pointer py-1 hover:underline">Link a project</summary>
          {available.length > 0 ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (selection) change.mutate({ action: 'link', projectId: selection })
              }}
            >
              <label>
                可連結的專案
                <NativeSelect
                  required
                  value={selection}
                  onChange={(event) => setSelection(event.target.value)}
                >
                  <NativeSelectOption value="">選擇專案</NativeSelectOption>
                  {available.map((p) => (
                    <NativeSelectOption key={p.id} value={p.id}>
                      {p.title}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button
                size="sm"
                variant="default"
                type="submit"
                disabled={!selection || change.isPending}
              >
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

export function RepositoryProjectViews({
  ownerId,
  repositoryId,
  subject,
  renderLink,
}: {
  ownerId: string
  repositoryId: string
  subject: string
  renderLink: (number: number, viewId: string, name: string) => ReactNode
}) {
  const query = useQuery(projectListOptions(subject, ownerId))
  if (query.isPending) return <p role="status">載入視圖中…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const projects = query.data.projects.filter(
    (project) =>
      project.views?.length && project.repositories.some((repo) => repo.id === repositoryId),
  )
  return (
    <section aria-label="專案視圖" className="grid gap-4">
      <h2 className="text-lg font-semibold">Views</h2>
      {projects.length ? (
        <div className="grid gap-3">
          {projects.map((project) => (
            <article key={project.id} className="min-w-0 border-b py-3">
              <h3 className="break-words font-medium">{project.title}</h3>
              <ul className="mt-2 divide-y">
                {project.views?.map((view) => (
                  <li key={view.id} className="break-words py-2">
                    {renderLink(project.number, view.id, view.name)}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      ) : (
        <p className="py-3 text-sm text-muted-foreground">已連結的專案尚無可見的已儲存視圖。</p>
      )}
    </section>
  )
}
