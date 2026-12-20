import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import { useForm, useSelector } from '@tanstack/react-form'
import * as v from 'valibot'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import type {
  ProjectField,
  ProjectViewSummary,
  ViewAction,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-view/manage-views.functions'
import { viewFields } from '../../../../../contexts/collaboration/contracts/project-view-manage-views.contract'
import { projectKeys } from '../project-query-keys.model'
import type { ProjectScope } from '../project-query-keys.model'

const viewFormSchema = v.required(v.object(viewFields))

const emptyRoadmap = { startFieldId: null, endFieldId: null, iterationFieldId: null }

export function ViewForm({
  scope,
  current,
  fields = [],
  onSaved,
  onDeleted,
}: {
  scope: ProjectScope
  current?: ProjectViewSummary
  fields?: Array<ProjectField>
  onSaved?: (id: string) => void
  onDeleted?: () => void
}) {
  const cache = useQueryClient(),
    [newId, setNewId] = useState(() => crypto.randomUUID()),
    [confirm, setConfirm] = useState(false)
  const change = useMutation({
    mutationFn: async (command: ViewAction) => {
      const result = await run({ data: { ...command, subject: scope.subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async (_result, command) => {
      await refreshFamilies(cache, [projectKeys.list(scope.subject, scope.ownerId)])
      if (command.action === 'delete') onDeleted?.()
      else if (command.action === 'create') {
        setNewId(crypto.randomUUID())
        onSaved?.(command.viewId)
      }
    },
  })
  const groupFields = fields.filter(
    (field) => field.kind === 'single-select' || field.kind === 'iteration',
  )
  const defaultValues: v.InferInput<typeof viewFormSchema> = {
    layout: current?.layout ?? 'table',
    roadmap: current?.roadmap ?? emptyRoadmap,
    groupFieldId:
      current?.groupFieldId ??
      groupFields.find((field) => field.role === 'status')?.id ??
      groupFields.at(0)?.id ??
      null,
    name: current?.name ?? '',
    filter: current?.filter ?? '',
    sort: current?.sort ?? 'source',
  }
  const form = useForm({
    defaultValues,
    validators: { onSubmit: viewFormSchema },
    onSubmit: ({ value }) => {
      if (change.isPending) return
      const currentFields = {
        projectId: scope.projectId,
        ...value,
        groupFieldId: value.layout === 'board' ? value.groupFieldId : null,
        roadmap: value.layout === 'roadmap' ? value.roadmap : null,
      }
      change.mutate(
        current
          ? { action: 'update', ...currentFields, viewId: current.id, version: current.version }
          : { action: 'create', ...currentFields, viewId: newId },
      )
    },
  })
  const layout = useSelector(form.store, (state) => state.values.layout)
  function textField(name: 'name' | 'filter') {
    return (
      <form.Field name={name}>
        {(field) => (
          <label>
            {name === 'name' ? m.view_name() : m.view_title_filter()}
            <Input
              name={field.name}
              aria-required={name === 'name' || undefined}
              aria-invalid={!!field.state.meta.errors.length}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            />
            {field.state.meta.errors[0] && (
              <span role="alert">{field.state.meta.errors[0].message}</span>
            )}
          </label>
        )}
      </form.Field>
    )
  }
  return (
    <form
      className="grid max-w-md gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      {textField('name')}
      <form.Field name="layout">
        {(field) => (
          <label>
            {m.view_layout()}
            <NativeSelect
              value={field.state.value}
              onChange={(event) => {
                const value = event.target.value
                field.handleChange(v.is(viewFormSchema.entries.layout, value) ? value : 'table')
              }}
            >
              <NativeSelectOption value="table">Table</NativeSelectOption>
              <NativeSelectOption value="board" disabled={!groupFields.length}>
                Board
              </NativeSelectOption>
              <NativeSelectOption value="matrix">{m.work_matrix()}</NativeSelectOption>
              <NativeSelectOption value="roadmap">Roadmap</NativeSelectOption>
            </NativeSelect>
          </label>
        )}
      </form.Field>
      {layout === 'board' && (
        <form.Field name="groupFieldId">
          {(field) => (
            <label>
              {m.group_field()}
              <NativeSelect
                value={field.state.value ?? ''}
                onChange={(event) => field.handleChange(event.target.value || null)}
              >
                <NativeSelectOption value="">{m.not_set()}</NativeSelectOption>
                {groupFields.map((group) => (
                  <NativeSelectOption key={group.id} value={group.id}>
                    {group.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
          )}
        </form.Field>
      )}
      {layout === 'roadmap' && (
        <form.Field name="roadmap">
          {(field) => {
            const config = field.state.value ?? emptyRoadmap
            return (
              <div className="grid gap-2">
                <label>
                  {m.roadmap_iteration()}
                  <NativeSelect
                    value={config.iterationFieldId ?? ''}
                    onChange={(event) =>
                      field.handleChange({
                        ...config,
                        iterationFieldId: event.target.value || null,
                        ...(event.target.value ? { startFieldId: null, endFieldId: null } : {}),
                      })
                    }
                  >
                    <NativeSelectOption value="">{m.not_set()}</NativeSelectOption>
                    {fields
                      .filter((f) => f.kind === 'iteration')
                      .map((f) => (
                        <NativeSelectOption key={f.id} value={f.id}>
                          {f.name}
                        </NativeSelectOption>
                      ))}
                  </NativeSelect>
                </label>
                {!config.iterationFieldId && (
                  <>
                    {(['startFieldId', 'endFieldId'] as const).map((key) => (
                      <label key={key}>
                        {key === 'startFieldId' ? m.roadmap_start() : m.roadmap_end()}
                        <NativeSelect
                          value={config[key] ?? ''}
                          onChange={(event) =>
                            field.handleChange({ ...config, [key]: event.target.value || null })
                          }
                        >
                          <NativeSelectOption value="">
                            {key === 'endFieldId' ? m.milestone() : m.not_set()}
                          </NativeSelectOption>
                          {fields
                            .filter((f) => f.kind === 'date')
                            .map((f) => (
                              <NativeSelectOption key={f.id} value={f.id}>
                                {f.name}
                              </NativeSelectOption>
                            ))}
                        </NativeSelect>
                      </label>
                    ))}
                  </>
                )}
              </div>
            )
          }}
        </form.Field>
      )}
      {textField('filter')}
      <form.Field name="sort">
        {(field) => (
          <label>
            {m.item_sort()}
            <NativeSelect
              name={field.name}
              value={field.state.value}
              onChange={(event) => {
                const value = event.target.value
                if (v.is(viewFields.sort, value)) field.handleChange(value)
              }}
            >
              <NativeSelectOption value="source">{m.source_order()}</NativeSelectOption>
              <NativeSelectOption value="asc">{m.title_ascending()}</NativeSelectOption>
              <NativeSelectOption value="desc">{m.title_descending()}</NativeSelectOption>
            </NativeSelect>
            {field.state.meta.errors[0] && (
              <span role="alert">{field.state.meta.errors[0].message}</span>
            )}
          </label>
        )}
      </form.Field>
      <Button type="submit" disabled={change.isPending}>
        {current
          ? m.save_view()
          : layout === 'matrix'
            ? m.create_matrix_view()
            : layout === 'roadmap'
              ? m.create_roadmap_view()
              : layout === 'board'
                ? m.create_board_view()
                : m.create_table_view()}
      </Button>
      {current && (
        <Button
          type="button"
          disabled={change.isPending}
          onClick={() =>
            confirm
              ? change.mutate({
                  action: 'delete',
                  viewId: current.id,
                  projectId: scope.projectId,
                  version: current.version,
                })
              : setConfirm(true)
          }
        >
          {confirm ? m.confirm_delete_view() : m.delete_view()}
        </Button>
      )}
      {confirm && (
        <Button type="button" onClick={() => setConfirm(false)}>
          {m.cancel_delete()}
        </Button>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </form>
  )
}
