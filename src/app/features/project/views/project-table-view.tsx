import * as m from '@/app/i18n/generated/messages.js'
import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type ColumnFiltersState,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { Button } from '@/shadcn/components/ui/button'
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shadcn/components/ui/table'
import { CircleDot, FileText } from 'lucide-react'
import type {
  ProjectField,
  ProjectItem,
  ProjectViewSummary,
} from '../../../../contexts/project/contracts/client.ts'
import {
  AddProjectField,
  EditProjectField,
  ProjectFieldCell,
  type FieldScope,
} from './project-field-controls'

const emptyFields: ProjectField[] = []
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
  items,
  view,
  renderItem,
  footer,
  fields = emptyFields,
  fieldScope,
  emptyText = '此視圖沒有可見的符合項目。',
}: {
  items: ProjectItem[]
  view: Pick<ProjectViewSummary, 'name' | 'filter' | 'sort'>
  renderItem: (item: ProjectItem) => ReactNode
  footer?: ReactNode
  fields?: ProjectField[]
  fieldScope?: FieldScope
  emptyText?: string
}) {
  const columnFilters = useMemo<ColumnFiltersState>(
    () => (view.filter ? [{ id: 'title', value: view.filter.toLocaleLowerCase() }] : []),
    [view.filter],
  )
  const sorting = useMemo<SortingState>(
    () =>
      view.sort === 'source'
        ? []
        : [
            { id: 'title', desc: view.sort === 'desc' },
            { id: 'id', desc: false },
          ],
    [view.sort],
  )
  const columns = useMemo<ColumnDef<ProjectItem>[]>(
    () => [
      ...projectColumns,
      ...fields.map((field) => ({
        id: 'field:' + field.id,
        accessorFn: (item: ProjectItem) =>
          item.fieldValues?.find((entry) => entry.fieldId === field.id)?.value,
      })),
    ],
    [fields],
  )
  const columnCount = 4 + fields.length + (fieldScope ? 1 : 0)
  const table = useReactTable({
    data: items,
    columns,
    getRowId: (item) => item.id,
    state: { columnFilters, sorting },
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
    getItemKey: useCallback((index: number) => rows[index]!.id, [rows]),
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
    <div role="region" aria-label={view.name} className="min-w-0 overflow-hidden rounded-lg border">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <h2 className="text-sm! font-semibold!">{view.name}</h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {m.item_count({ count: rows.length })}
          </span>
          {rows.length > 60 && (
            <Button type="button" variant="outline" size="sm" onClick={() => setShowAll(!showAll)}>
              {showAll ? m.visible_items_only() : m.show_all_items()}
            </Button>
          )}
        </div>
      </div>
      <div
        ref={scroll}
        role={windowed ? 'region' : undefined}
        aria-label={windowed ? m.scrollable_project_items() : undefined}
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
          className="w-full min-w-[30rem] table-fixed text-left text-sm"
          style={{ minWidth: 640 + fields.length * 160 + (fieldScope ? 112 : 0) }}
          aria-rowcount={windowed ? rows.length + 1 : undefined}
        >
          <TableHeader className="sticky top-0 z-10 bg-muted">
            <TableRow>
              <TableHead scope="col" className="w-12 border-r text-center">
                #
              </TableHead>
              <TableHead scope="col" aria-sort={titleSort[view.sort]} className="border-r">
                {m.items()}
              </TableHead>
              <TableHead scope="col" className="w-36 sm:w-52">
                {m.source()}
              </TableHead>
              <TableHead scope="col" className="w-40 border-l">
                {m.milestone()}
              </TableHead>
              {fields.map((field) => (
                <TableHead key={field.id} scope="col" className="w-40 border-l">
                  {fieldScope ? (
                    <EditProjectField
                      key={fieldScope.projectId + ':' + field.id}
                      field={field}
                      scope={fieldScope}
                    />
                  ) : (
                    field.name
                  )}
                </TableHead>
              ))}
              {fieldScope && (
                <TableHead scope="col" className="w-28 border-l">
                  <AddProjectField scope={fieldScope} />
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={columnCount} className="h-24 text-center text-muted-foreground">
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
            {before > 0 && (
              <tr aria-hidden="true">
                <td colSpan={columnCount} style={{ height: before }} />
              </tr>
            )}
            {displayedRows.map(({ id, original: item }, index) => {
              const virtualIndex = windowed ? virtualRows[index]?.index : undefined
              return (
                <TableRow
                  key={id}
                  data-index={virtualIndex}
                  aria-rowindex={virtualIndex === undefined ? undefined : virtualIndex + 2}
                  ref={windowed ? virtual.measureElement : undefined}
                >
                  <TableCell className="border-r text-center text-xs text-muted-foreground">
                    {(virtualIndex ?? index) + 1}
                  </TableCell>
                  <TableCell className="border-r whitespace-normal">
                    <div className="flex min-w-0 items-center gap-2 break-words">
                      {item.kind === 'draft' ? (
                        <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      ) : (
                        <CircleDot className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      )}
                      <div className="min-w-0">{renderItem(item)}</div>
                    </div>
                  </TableCell>
                  <TableCell className="truncate text-muted-foreground">
                    {item.kind === 'draft'
                      ? m.project_draft()
                      : item.repositoryName + ' #' + item.number}
                  </TableCell>
                  <TableCell className="border-l whitespace-normal">
                    {item.kind === 'issue' && item.milestone ? (
                      <>
                        {item.milestone.title}
                        {item.milestone.dueOn && (
                          <div className="text-xs text-muted-foreground">
                            {item.milestone.dueOn}
                          </div>
                        )}
                      </>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                  {fields.map((field) => (
                    <TableCell key={field.id} className="border-l p-1">
                      <ProjectFieldCell field={field} item={item} scope={fieldScope} />
                    </TableCell>
                  ))}
                  {fieldScope && <TableCell aria-hidden="true" />}
                </TableRow>
              )
            })}
            {after > 0 && (
              <tr aria-hidden="true">
                <td colSpan={columnCount} style={{ height: after }} />
              </tr>
            )}
          </TableBody>
        </table>
      </div>
      {footer && <div className="border-t bg-background px-3 py-2">{footer}</div>}
    </div>
  )
}
