import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  ProjectItemOperations,
  ProjectOperationScope,
  ProjectViewOperations,
} from './project-operations.view'
import type { Project } from '../../features/project/project-public.entry'

/** Display source dates and assigned iterations; never create CalendarEntry copies. */
function ProjectDateAgenda({ project }: { project: Project }) {
  const dates = (project.fields ?? []).filter(
    (field) => field.kind === 'date' || field.kind === 'iteration',
  )
  const rows = project.items.flatMap((item) =>
    dates.flatMap((field) => {
      const value = item.fieldValues?.find(
        (candidateValue) => candidateValue.fieldId === field.id,
      )?.value
      if (typeof value !== 'string') return []
      if (field.kind === 'date')
        return [
          {
            key: JSON.stringify([item.id, field.id]),
            title: item.title,
            label: field.name,
            start: value,
            end: value,
          },
        ]
      const period = field.options.find((option) => option.id === value)
      return period?.startOn && period.endOn
        ? [
            {
              key: JSON.stringify([item.id, field.id]),
              title: item.title,
              label: field.name + ' · ' + period.name,
              start: period.startOn,
              end: period.endOn,
            },
          ]
        : []
    }),
  )
  rows.sort((a, b) => a.start.localeCompare(b.start) || a.key.localeCompare(b.key))
  return (
    <section aria-label={m.project_date_agenda()} className="grid gap-2">
      <h3>{m.project_date_agenda()}</h3>
      {rows.length ? (
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li className="ui-panel grid gap-1" key={row.key}>
              <strong>{row.title}</strong>
              <span>{row.label}</span>
              <span className="text-sm">
                {row.start}
                {row.end !== row.start ? ' – ' + row.end : ''}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.no_project_dates()}</p>
      )}
    </section>
  )
}

/** Use the existing scoped source operations and queries for Tasks and Calendar. */
export function ProjectWorkSources({
  subject,
  owners,
  defaultOwner,
  view,
}: {
  subject: string
  owners: ReadonlyArray<{ id: string; name: string }>
  defaultOwner: string
  view: 'tasks' | 'calendar'
}) {
  return (
    <section
      aria-label={view === 'tasks' ? m.project_work_tool() : m.project_calendar_tool()}
      className="ui-panel grid min-w-0 gap-3"
    >
      <h2>{view === 'tasks' ? m.project_work_tool() : m.project_calendar_tool()}</h2>
      <p>{m.project_source_tools_explanation()}</p>
      <ProjectOperationScope
        subject={subject}
        owners={owners}
        defaultOwner={defaultOwner}
        create={view === 'tasks'}
        render={(selection) =>
          view === 'tasks' ? (
            <ProjectItemOperations {...selection} />
          ) : (
            <>
              <ProjectDateAgenda project={selection.project} />
              <ProjectViewOperations {...selection} />
            </>
          )
        }
      />
    </section>
  )
}
