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
import type {
  ProjectListEntry,
  ProjectItem,
  ProjectViewSummary,
} from '../../../../contexts/project/contracts/client.ts'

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
  const table = useReactTable({
    data: project.items,
    columns: projectColumns,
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
