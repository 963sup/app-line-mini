import * as m from '@/app/i18n/generated/messages.js'
import { useState, type ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '../../feedback/failure-text'
import {
  ConvertDraftIssue,
  CreateDraftIssue,
  CreateProjectForm,
  ItemArchiveButton,
  ProjectItems,
  ProjectSettings,
  ProjectTableView,
  ProjectBoardView,
  ProjectRoadmapView,
  RemoveProjectIssue,
  ViewForm,
  useProjectList,
  type Project,
  type ProjectSettingsAction,
} from '../../features/project'

type ProjectSelection = {
  subject: string
  ownerId: string
  project: Project
  manage: boolean
  clearSelection: () => void
}

export function ProjectOperationScope({
  subject,
  owners,
  defaultOwner,
  create = false,
  render,
}: {
  subject: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  create?: boolean
  render: (selection: ProjectSelection) => ReactNode
}) {
  const [ownerId, setOwnerId] = useState(
    owners.some((owner) => owner.id === defaultOwner) ? defaultOwner : subject,
  )
  const [selectedNumber, setNumber] = useState<number>()
  const directory = useProjectList(subject, ownerId, { summaryOnly: true })
  const projects = directory.data?.projects ?? []
  const selected = projects.find((project) => project.number === selectedNumber)
  return (
    <div className="grid min-w-0 gap-3">
      <label>
        {m.project_owner_zh()}
        <NativeSelect
          value={ownerId}
          onChange={(event) => {
            setOwnerId(event.target.value)
            setNumber(undefined)
          }}
        >
          {owners.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {directory.isPending && <p role="status">{m.loading_project_list()}</p>}
      {create && directory.isSuccess && (subject === ownerId || directory.data.canCreate) && (
        <CreateProjectForm
          key={ownerId}
          subject={subject}
          ownerId={ownerId}
          label={m.create_project()}
          onCreated={async (number) => setNumber(number)}
        />
      )}
      <label>
        {m.target_project()}
        <NativeSelect
          value={selected?.number ?? ''}
          onChange={(event) => setNumber(Number(event.target.value) || undefined)}
        >
          <NativeSelectOption value="">{m.select_project()}</NativeSelectOption>
          {projects.map((project) => (
            <NativeSelectOption key={project.id} value={project.number}>
              {project.title}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {selected && !directory.isError && owners.some(({ id }) => id === ownerId) && (
        <SelectedProject
          key={JSON.stringify([subject, ownerId, selected.id])}
          subject={subject}
          ownerId={ownerId}
          number={selected.number}
          render={render}
          clearSelection={() => setNumber(undefined)}
        />
      )}
    </div>
  )
}

function SelectedProject({
  subject,
  ownerId,
  number,
  render,
  clearSelection,
}: {
  subject: string
  ownerId: string
  number: number
  render: (selection: ProjectSelection) => ReactNode
  clearSelection: () => void
}) {
  const query = useProjectList(subject, ownerId, { projectNumber: number })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.isPending) return <p role="status">{m.loading_project()}</p>
  const project = query.data.projects.find((entry) => entry.number === number)
  if (!project) return <p role="status">{m.project_unavailable()}</p>
  const manage = subject === ownerId || query.data.canCreate === true
  return render({ subject, ownerId, project, manage, clearSelection })
}

const settings = {
  rename: '更新名稱',
  close: '關閉',
  reopen: '重新開啟',
  setVisibility: '設定公開性',
  delete: '刪除',
} satisfies Record<ProjectSettingsAction, string>

export function ProjectLifecycleOperations({
  subject,
  ownerId,
  project,
  manage,
  clearSelection,
}: ProjectSelection) {
  const [operation, setOperation] = useState<ProjectSettingsAction>()
  return (
    <div className="grid gap-2">
      <p>
        #{project.number} {project.title} · {project.lifecycle?.closed ? m.closed() : m.opening()} ·{' '}
        {project.visibility?.visible ? m.public_zh() : m.private_zh()}
      </p>
      {manage && (
        <>
          <div className="flex flex-wrap gap-2" aria-label={m.project_operations()}>
            {(Object.keys(settings) as ProjectSettingsAction[]).map((action) => (
              <Button
                key={action}
                variant="outline"
                aria-expanded={operation === action}
                onClick={() => setOperation(operation === action ? undefined : action)}
              >
                {settings[action]}
              </Button>
            ))}
          </div>
          {operation && (
            <ProjectSettings
              key={operation}
              operation={operation}
              project={project}
              subject={subject}
              ownerId={ownerId}
              onDeleted={clearSelection}
            />
          )}
        </>
      )}
    </div>
  )
}

export function ProjectItemOperations({ subject, ownerId, project, manage }: ProjectSelection) {
  const [itemId, setItemId] = useState<string>()
  const [filter, setFilter] = useState('')
  const [archived, setArchived] = useState(false)
  const scope = { subject, ownerId, projectId: project.id }
  return (
    <ProjectItems
      project={project}
      itemId={itemId}
      filter={filter}
      onFilter={setFilter}
      archived={archived}
      toolbar={
        <Button
          variant="outline"
          onClick={() => {
            setItemId(undefined)
            setArchived(!archived)
          }}
        >
          {archived ? m.view_active_items() : m.view_archived_items()}
        </Button>
      }
      fieldScope={manage ? scope : undefined}
      addItem={manage && !archived ? <CreateDraftIssue {...scope} onCreated={setItemId} /> : null}
      renderItem={(item) => (
        <Button variant="link" onClick={() => setItemId(item.id)}>
          {item.title}
        </Button>
      )}
      renderSource={(item) => (
        <span>
          {item.repositoryName} · #{item.number}
        </span>
      )}
      renderDraftAction={
        manage
          ? (id) => <ConvertDraftIssue key={'convert:' + id} {...scope} itemId={id} />
          : undefined
      }
      renderArchive={
        manage
          ? (id, isArchived) => (
              <div key={'archive:' + id} className="grid gap-2">
                <ItemArchiveButton {...scope} itemId={id} archived={isArchived} />
                {[...project.items, ...(project.archivedItems ?? [])].some(
                  (item) => item.id === id && item.kind === 'issue',
                ) && (
                  <RemoveProjectIssue
                    {...scope}
                    itemId={id}
                    onRemoved={() => setItemId(undefined)}
                  />
                )}
              </div>
            )
          : undefined
      }
      closeDetail={
        <Button variant="outline" onClick={() => setItemId(undefined)}>
          {m.close_item_details()}
        </Button>
      }
    />
  )
}

export function ProjectViewOperations({ subject, ownerId, project, manage }: ProjectSelection) {
  const [viewId, setViewId] = useState('')
  const [create, setCreate] = useState(false)
  const view = project.views?.find(({ id }) => id === viewId)
  const scope = { subject, ownerId, projectId: project.id }
  return (
    <div className="grid min-w-0 gap-3">
      {manage && (
        <Button variant="outline" aria-expanded={create} onClick={() => setCreate(!create)}>
          {create ? m.collapse_add_view() : m.add_view()}
        </Button>
      )}
      {create && manage && (
        <ViewForm
          scope={scope}
          fields={project.fields}
          onSaved={(id) => {
            setViewId(id)
            setCreate(false)
          }}
        />
      )}
      <label>
        {m.saved_views()}
        <NativeSelect value={view?.id ?? ''} onChange={(event) => setViewId(event.target.value)}>
          <NativeSelectOption value="">{m.select_view()}</NativeSelectOption>
          {project.views?.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {view && (
        <>
          {manage && (
            <ViewForm
              key={view.id + ':' + view.version}
              scope={scope}
              current={view}
              fields={project.fields}
              onDeleted={() => setViewId('')}
            />
          )}
          {view.layout === 'roadmap' ? (
            <ProjectRoadmapView
              items={project.items}
              view={view}
              renderItem={(item) => <span>{item.title}</span>}
              fields={project.fields}
              fieldScope={manage ? scope : undefined}
            />
          ) : view.layout === 'board' ? (
            <ProjectBoardView
              items={project.items}
              view={view}
              renderItem={(item) => <span>{item.title}</span>}
              fields={project.fields}
              fieldScope={manage ? scope : undefined}
            />
          ) : (
            <ProjectTableView
              items={project.items}
              view={view}
              renderItem={(item) => <span>{item.title}</span>}
              fields={project.fields}
            />
          )}
        </>
      )}
    </div>
  )
}
