import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import type {
  ProjectField,
  ProjectItem,
  ProjectViewSummary,
} from '../../../../contexts/project/contracts/client.ts'
import { ProjectFieldCell, type FieldScope } from './project-field-controls'

export function ProjectBoardView({
  items,
  view,
  renderItem,
  fields = [],
  fieldScope,
}: {
  items: ProjectItem[]
  view: ProjectViewSummary
  renderItem: (item: ProjectItem) => ReactNode
  fields?: ProjectField[]
  fieldScope?: FieldScope
}) {
  const field = fields.find(
    (field) =>
      field.id === view.groupFieldId &&
      (field.kind === 'single-select' || field.kind === 'iteration'),
  )
  const visible = items.filter((item) =>
    item.title.toLocaleLowerCase().includes(view.filter.toLocaleLowerCase()),
  )
  if (view.sort !== 'source')
    visible.sort(
      (a, b) =>
        a.title.localeCompare(b.title) * (view.sort === 'desc' ? -1 : 1) ||
        a.id.localeCompare(b.id),
    )
  const columns = [{ id: null, name: m.not_set() }, ...(field?.options ?? [])]
  const groups = new Map(columns.map((column) => [column.id, [] as ProjectItem[]]))
  for (const item of visible) {
    const value = item.fieldValues?.find((entry) => entry.fieldId === field?.id)?.value
    const group = typeof value === 'string' && groups.has(value) ? value : null
    groups.get(group)!.push(item)
  }
  return (
    <section aria-label={view.name} className="grid min-w-0 gap-3">
      <h2>{view.name}</h2>
      {!field && <p role="status">{m.group_field_unavailable()}</p>}
      <div className="flex min-w-0 gap-3 overflow-x-auto pb-3">
        {columns.map((column) => {
          const cards = groups.get(column.id)!
          return (
            <section
              key={column.id ?? 'unset'}
              aria-label={column.name}
              className="w-64 shrink-0 rounded-lg border bg-muted/30 p-3"
            >
              <h3 className="mb-3 flex justify-between gap-2 text-sm font-semibold">
                {column.name}
                <span>{cards.length}</span>
              </h3>
              <div className="grid gap-2">
                {cards.map((item) => (
                  <article key={item.id} className="grid gap-1 rounded-md border bg-background p-3">
                    <div className="break-words">{renderItem(item)}</div>
                    {item.kind === 'issue' && (
                      <span className="text-xs text-muted-foreground">
                        {item.repositoryName} #{item.number}
                      </span>
                    )}
                    {field && <ProjectFieldCell field={field} item={item} scope={fieldScope} />}
                  </article>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </section>
  )
}
