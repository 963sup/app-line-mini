import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useState } from 'react'
import type { ReactNode } from 'react'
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
  if (query.isPending) return <p role="status">{m.loading_projects()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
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
    <section aria-label={m.project_links()} className="grid gap-3">
      <h2 className="text-lg font-semibold">{m.projects_nav()}</h2>
      <Input
        aria-label={m.search_linked_projects()}
        placeholder={m.search_project_name()}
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
                  {m.unlink()}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-3 text-sm text-muted-foreground">
          {linked.length ? m.no_search_matching_projects() : m.no_visible_project_links()}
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
                {m.linkable_projects()}
                <NativeSelect
                  required
                  value={selection}
                  onChange={(event) => setSelection(event.target.value)}
                >
                  <NativeSelectOption value="">{m.select_project()}</NativeSelectOption>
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
                {m.link_project()}
              </Button>
            </form>
          ) : (
            <p>{m.no_linkable_projects()}</p>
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
  if (query.isPending) return <p role="status">{m.loading_views()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  const projects = query.data.projects.filter(
    (project) =>
      project.views?.length && project.repositories.some((repo) => repo.id === repositoryId),
  )
  return (
    <section aria-label={m.project_view()} className="grid gap-4">
      <h2 className="text-lg font-semibold">{m.views_nav()}</h2>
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
        <p className="py-3 text-sm text-muted-foreground">{m.linked_project_no_views()}</p>
      )}
    </section>
  )
}
