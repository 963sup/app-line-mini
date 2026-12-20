import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useProjectList } from '../project/project-queries.model'
import type {
  TaskRequest,
  TaskRow,
} from '../../../../../contexts/collaboration/contracts/project-task-task.contract.ts'

type Move = Extract<TaskRequest, { action: 'move-to-project' }>

/** Choose a live personal Project and explicit deadline field; the source transaction decides eligibility. */
export function MoveTaskForm({
  subject,
  row,
  busy,
  onMove,
  onCancel,
}: {
  subject: string
  row: TaskRow
  busy: boolean
  onMove: (command: Move) => void
  onCancel: () => void
}) {
  const [number, setNumber] = useState(0)
  const directory = useProjectList(subject, subject, { summaryOnly: true })
  return (
    <section aria-label={m.move_task_to_project()} className="grid gap-2">
      <p>{m.move_task_explanation()}</p>
      {directory.isPending && <p role="status">{m.loading_project_list()}</p>}
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      <label>
        {m.target_project()}
        <NativeSelect
          value={number || ''}
          disabled={busy}
          onChange={(event) => setNumber(Number(event.target.value))}
        >
          <NativeSelectOption value="">{m.select_project()}</NativeSelectOption>
          {directory.data?.projects
            .filter((project) => !project.lifecycle?.closed)
            .map((project) => (
              <NativeSelectOption key={project.id} value={project.number}>
                {project.title}
              </NativeSelectOption>
            ))}
        </NativeSelect>
      </label>
      {number > 0 && (
        <MoveDestination
          key={number}
          subject={subject}
          number={number}
          row={row}
          busy={busy}
          onMove={onMove}
        />
      )}
      <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
        {m.cancel()}
      </Button>
    </section>
  )
}

function MoveDestination({
  subject,
  number,
  row,
  busy,
  onMove,
}: {
  subject: string
  number: number
  row: TaskRow
  busy: boolean
  onMove: (command: Move) => void
}) {
  const query = useProjectList(subject, subject, { projectNumber: number })
  const [dateFieldId, setDateFieldId] = useState('')
  if (query.isPending) return <p role="status">{m.loading_project()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const project = query.data.projects.find((candidateProject) => candidateProject.number === number)
  if (!project || project.lifecycle?.closed) return <p role="status">{m.project_unavailable()}</p>
  const fields = project.fields?.filter((field) => field.kind === 'date') ?? []
  return (
    <form
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (busy || (row.date !== null && !fields.some((field) => field.id === dateFieldId))) return
        onMove({
          subject,
          ownerId: subject,
          id: row.id,
          action: 'move-to-project',
          projectId: project.id,
          dateFieldId: row.date === null ? null : dateFieldId,
          expectedTitle: row.title,
          expectedDate: row.date,
        })
      }}
    >
      {row.date !== null && (
        <label>
          {m.move_task_date_field()}
          <NativeSelect
            value={dateFieldId}
            disabled={busy}
            onChange={(event) => setDateFieldId(event.target.value)}
          >
            <NativeSelectOption value="">{m.not_set()}</NativeSelectOption>
            {fields.map((field) => (
              <NativeSelectOption key={field.id} value={field.id}>
                {field.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      <Button
        type="submit"
        disabled={busy || (row.date !== null && !fields.some((field) => field.id === dateFieldId))}
        data-operation-id="project.task.moveToProject"
      >
        {m.confirm_move_task()}
      </Button>
    </form>
  )
}
