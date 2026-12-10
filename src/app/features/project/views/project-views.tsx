import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useForm } from '@tanstack/react-form'
import * as v from 'valibot'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import type { ProjectListEntry } from '../../../../contexts/project/contracts/client.ts'
import type { ProjectItem } from '../../../../contexts/project/contracts/client.ts'
import type { ProjectViewSummary } from '../../../../contexts/project/contracts/client.ts'
import type { ViewAction } from '../../../../contexts/project/contracts/client.ts'
import { run } from '../../../../routes/functions/project/project-view/manage-views.functions'
import { viewFields } from '../../../../contexts/project/contracts/operations/project-view/manage-views.contract'
import { projectKeys } from '../query-keys'
const viewFormSchema = v.object(viewFields)

type Scope = { subject: string; ownerId: string; projectId: string }
export function ViewForm({
  scope,
  current,
  onSaved,
  onDeleted,
}: {
  scope: Scope
  current?: ProjectViewSummary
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
      await cache.invalidateQueries({ queryKey: projectKeys.list(scope.subject, scope.ownerId) })
      if (command.action === 'delete') onDeleted?.()
      else if (command.action === 'create') {
        setNewId(crypto.randomUUID())
        onSaved?.(command.viewId)
      }
    },
  })
  const defaultValues: { name: string; filter: string; sort: string } = {
    name: current?.name ?? '',
    filter: current?.filter ?? '',
    sort: current?.sort ?? 'source',
  }
  const form = useForm({
    defaultValues,
    validators: { onSubmit: viewFormSchema },
    onSubmit: ({ value }) => {
      if (change.isPending) return
      const fields = { projectId: scope.projectId, ...v.parse(viewFormSchema, value) }
      change.mutate(
        current
          ? { action: 'update', ...fields, viewId: current.id, version: current.version }
          : { action: 'create', ...fields, viewId: newId },
      )
    },
  })
  return (
    <form
      className="grid max-w-md gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        void form.handleSubmit()
      }}
    >
      <form.Field name="name">
        {(field) => (
          <label>
            視圖名稱
            <Input
              name={field.name}
              aria-required="true"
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
      <form.Field name="filter">
        {(field) => (
          <label>
            視圖標題篩選
            <Input
              name={field.name}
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
      <form.Field name="sort">
        {(field) => (
          <label>
            項目排序
            <NativeSelect
              name={field.name}
              value={field.state.value}
              onChange={(event) => field.handleChange(event.target.value)}
            >
              <NativeSelectOption value="source">來源順序</NativeSelectOption>
              <NativeSelectOption value="asc">標題升序</NativeSelectOption>
              <NativeSelectOption value="desc">標題降序</NativeSelectOption>
            </NativeSelect>
            {field.state.meta.errors[0] && (
              <span role="alert">{field.state.meta.errors[0].message}</span>
            )}
          </label>
        )}
      </form.Field>
      <Button type="submit" disabled={change.isPending}>
        {current ? '儲存視圖' : '建立表格視圖'}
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
          {confirm ? '確認刪除視圖' : '刪除視圖'}
        </Button>
      )}
      {confirm && (
        <Button type="button" onClick={() => setConfirm(false)}>
          取消刪除
        </Button>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </form>
  )
}
const projectColumns: ColumnDef<ProjectItem>[] = [
  {
    accessorKey: 'title',
    filterFn: (row, _column, filter: string) =>
      row.original.title.toLocaleLowerCase().includes(filter),
    sortingFn: (a, b) => a.original.title.localeCompare(b.original.title),
  },
  {
    accessorKey: 'id',
    sortingFn: (a, b) => a.original.id.localeCompare(b.original.id),
  },
]

export function ProjectTableView({
  project,
  view,
  renderItem,
}: {
  project: ProjectListEntry
  view: ProjectViewSummary
  renderItem: (item: ProjectItem) => ReactNode
}) {
  const table = useReactTable({
    data: project.items,
    columns: projectColumns,
    getRowId: (item) => item.id,
    autoResetPageIndex: false,
    state: {
      columnFilters: view.filter ? [{ id: 'title', value: view.filter.toLocaleLowerCase() }] : [],
      sorting:
        view.sort === 'source'
          ? []
          : [
              { id: 'title', desc: view.sort === 'desc' },
              { id: 'id', desc: false },
            ],
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
  })
  const rows = table.getRowModel().rows
  const scroll = useRef<HTMLDivElement>(null)
  const [showAll, setShowAll] = useState(false)
  const windowed = rows.length > 60 && !showAll
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroll.current,
    getItemKey: (index) => rows[index]!.id,
    estimateSize: () => 36,
    overscan: 8,
    enabled: windowed,
  })
  const virtualRows = virtual.getVirtualItems()
  const displayedRows = windowed ? virtualRows.map(({ index }) => rows[index]!) : rows
  const first = virtualRows[0]
  const last = virtualRows.at(-1)
  const before = windowed && first ? first.start : 0
  const after = windowed && last ? virtual.getTotalSize() - last.end : 0
  const titleSort = { source: 'none', asc: 'ascending', desc: 'descending' } as const
  return (
    <section aria-label={view.name}>
      <h2>{view.name}</h2>
      {rows.length > 60 && (
        <Button type="button" variant="outline" onClick={() => setShowAll(!showAll)}>
          {showAll ? '只顯示可見項目' : '顯示所有項目'}
        </Button>
      )}
      {rows.length ? (
        <div
          ref={scroll}
          role={windowed ? 'region' : undefined}
          aria-label={windowed ? '可捲動的專案項目' : undefined}
          tabIndex={windowed ? 0 : undefined}
          onKeyDown={(event) => {
            if (!windowed || event.target !== event.currentTarget || event.key !== 'End') return
            // 未量測的列會改變總高度；將終點交給 virtualizer，讓它在量測後仍對齊最後一列。
            event.preventDefault()
            virtual.scrollToEnd()
          }}
          className={windowed ? 'min-w-0 max-h-[65vh] overflow-auto' : 'min-w-0 overflow-x-auto'}
        >
          <table
            className="w-full text-left"
            aria-rowcount={windowed ? rows.length + 1 : undefined}
          >
            <thead className={windowed ? 'sticky top-0 bg-background' : undefined}>
              <tr>
                <th scope="col" aria-sort={titleSort[view.sort]}>
                  項目
                </th>
                <th scope="col">來源</th>
              </tr>
            </thead>
            <tbody>
              {before > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={2} style={{ height: before }} />
                </tr>
              )}
              {displayedRows.map(({ id, original: item }, index) => {
                const virtualIndex = windowed ? virtualRows[index]?.index : undefined
                return (
                  <tr
                    key={id}
                    data-index={virtualIndex}
                    aria-rowindex={virtualIndex === undefined ? undefined : virtualIndex + 2}
                    ref={windowed ? virtual.measureElement : undefined}
                  >
                    <td>{renderItem(item)}</td>
                    <td>{item.kind === 'draft' ? '專案草稿' : item.repositoryName}</td>
                  </tr>
                )
              })}
              {after > 0 && (
                <tr aria-hidden="true">
                  <td colSpan={2} style={{ height: after }} />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <p>此視圖沒有可見的符合項目。</p>
      )}
    </section>
  )
}
