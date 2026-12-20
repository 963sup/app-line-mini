import { projectDateTimestamp } from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { selectProjectItems } from './project-select-project-items.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import type {
  ProjectField,
  ProjectItem,
  ProjectViewSummary,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { ProjectFieldCell } from './project-field-controls.view'
import type { ProjectScope } from '../project-query-keys.model'

const day = 86_400_000
const label = (time: number) => new Date(time).toISOString().slice(0, 10)

export function ProjectRoadmapView({
  items,
  view,
  fields = [],
  renderItem,
  fieldScope,
}: {
  items: Array<ProjectItem>
  view: ProjectViewSummary
  fields?: Array<ProjectField>
  renderItem: (item: ProjectItem) => ReactNode
  fieldScope?: ProjectScope
}) {
  const config = view.roadmap ?? { startFieldId: null, endFieldId: null, iterationFieldId: null }
  const value = (item: ProjectItem, id: string | null) =>
    item.fieldValues?.find((field) => field.fieldId === id)?.value
  const iteration = fields.find(
    (field) => field.id === config.iterationFieldId && field.kind === 'iteration',
  )
  const dates = fields.filter(
    (field) =>
      field.kind === 'date' && (field.id === config.startFieldId || field.id === config.endFieldId),
  )
  const visible = selectProjectItems(items, view)
  const rows = visible.map((item) => {
    const period = iteration?.options.find((option) => option.id === value(item, iteration.id))
    const start = config.iterationFieldId
      ? projectDateTimestamp(period?.startOn)
      : projectDateTimestamp(value(item, config.startFieldId))
    const end = config.iterationFieldId
      ? projectDateTimestamp(period?.endOn)
      : projectDateTimestamp(
          config.endFieldId
            ? value(item, config.endFieldId)
            : item.kind === 'issue'
              ? item.milestone?.dueOn
              : undefined,
        )
    const from = start ?? end
    const to = end ?? start
    return { item, from, to, scheduled: from !== undefined && to !== undefined && from <= to }
  })
  const scheduled = rows.filter(
    (row): row is typeof row & { from: number; to: number } => row.scheduled,
  )
  const first = scheduled.reduce((min, row) => Math.min(min, row.from), Infinity)
  const last = scheduled.reduce((max, row) => Math.max(max, row.to), -Infinity)
  const span = Math.max(day, last - first + day)
  const controls = (item: ProjectItem) =>
    (iteration ? [iteration] : dates).map((field) => (
      <ProjectFieldCell key={field.id} field={field} item={item} scope={fieldScope} />
    ))
  return (
    <section aria-label={view.name} className="grid min-w-0 gap-3">
      <h2>{view.name}</h2>
      {scheduled.length > 0 && (
        <div className="overflow-x-auto rounded-lg border">
          <div className="min-w-[42rem]">
            <div className="grid grid-cols-[16rem_minmax(0,1fr)] border-b p-2">
              <span>{m.items()}</span>
              <div className="flex justify-between text-sm">
                <time>{label(first)}</time>
                <time>{label(last)}</time>
              </div>
            </div>
            {scheduled.map(({ item, from, to }) => (
              <div
                key={item.id}
                className="grid grid-cols-[16rem_minmax(0,1fr)] items-center border-b p-2"
              >
                <div className="grid gap-1 pr-3">
                  {renderItem(item)}
                  {controls(item)}
                </div>
                <div className="grid gap-1">
                  <span className="text-xs text-muted-foreground">
                    {label(from)} – {label(to)}
                  </span>
                  <div
                    className="relative h-5 rounded bg-muted"
                    aria-label={item.title + ': ' + label(from) + ' – ' + label(to)}
                  >
                    <div
                      className="absolute inset-y-0 min-w-1 rounded bg-primary"
                      style={{
                        left: ((from - first) / span) * 100 + '%',
                        width: ((to - from + day) / span) * 100 + '%',
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      <section aria-label={m.unscheduled_items()} className="grid gap-2">
        <h3>{m.unscheduled_items()}</h3>
        {rows
          .filter((row) => !row.scheduled)
          .map(({ item }) => (
            <div key={item.id} className="rounded border p-2">
              {renderItem(item)}
              {controls(item)}
            </div>
          ))}
      </section>
    </section>
  )
}
