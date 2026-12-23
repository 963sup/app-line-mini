import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Input } from '../../../../shadcn/components/ui/input'
import { Button } from '../../../../shadcn/components/ui/button'
import { useProjectRepositoryLink } from './project-change-project-repository-link.model'
import { useProjectList } from '../project/project-queries.model'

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
  const query = useProjectList(subject, ownerId)
  const [selection, setSelection] = useState('')
  const [search, setSearch] = useState('')
  const change = useProjectRepositoryLink(subject, ownerId, () => setSelection(''))
  if (query.isPending) return <p role="status">{m.loading_projects()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  const linked = query.data.projects.filter((p) =>
    p.repositories.some((r) => r.id === repositoryId),
  )
  const available = query.data.projects.filter(
    (p) => !p.repositories.some((r) => r.id === repositoryId),
  )
  const shown = linked.filter((p) =>
    p.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
  )
  const manage = canEdit && query.data.canLinkRepository
  return (
    <section aria-label={m.project_links()} className="grid gap-3">
      <header className="repo-toolbar">
        <h2 className="text-lg font-semibold">{m.projects_nav()}</h2>
        <Badge variant="secondary">{shown.length}</Badge>
      </header>
      <Input
        aria-label={m.search_linked_projects()}
        placeholder={m.search_project_name()}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {shown.length ? (
        <ul className="resource-list">
          {shown.map((p) => (
            <li
              key={p.id}
              className="resource-list-row flex flex-wrap items-center gap-3 [&>a]:min-w-0 [&>a]:flex-1 [&>a]:font-medium"
            >
              <span className="text-muted-foreground">#{p.number}</span>
              {renderLink(p.number, p.title)}{' '}
              {manage && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() => change.mutate({ action: 'unlink', projectId: p.id, repositoryId })}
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
          <summary className="w-fit cursor-pointer py-1 hover:underline">
            {m.link_project()}
          </summary>
          {available.length > 0 ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (selection) change.mutate({ action: 'link', projectId: selection, repositoryId })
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
  const query = useProjectList(subject, ownerId)
  if (query.isPending) return <p role="status">{m.loading_views()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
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
              <ul className="resource-list mt-2">
                {project.views?.map((view) => (
                  <li
                    key={view.id}
                    className="resource-list-row flex min-w-0 items-center gap-2 wrap-anywhere"
                  >
                    <Badge variant="outline">
                      {view.layout === 'table'
                        ? m.table_nav()
                        : view.layout === 'board'
                          ? m.repo_board()
                          : view.layout === 'matrix'
                            ? m.repo_matrix()
                            : m.repo_roadmap()}
                    </Badge>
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
