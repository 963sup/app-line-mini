import { NativeSelect } from '@/interfaces/shadcn/components/ui/native-select'
import { useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/interfaces/shadcn/components/ui/table'
import type {
  ProjectItem,
  ProjectViewSummary,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { selectProjectItems } from './project-select-project-items.model'
import type { MatrixSectionData } from './project-work-matrix.model'
import { workMatrix } from './project-work-matrix.model'

import { WorkExplorer } from './project-work-explorer.view'
import type { GraphScope } from './project-work-explorer.view'

const width = 18
type Render = (item: ProjectItem) => ReactNode

/** Keep the label and row summary visible when scrolling on a phone. */
function MatrixSection({
  section,
  renderItem,
}: {
  section: MatrixSectionData
  renderItem: Render
}) {
  const [column, selectColumn] = useState('')
  const [page, setPage] = useState(0)
  const incomplete = section.columns.has(column)
    ? [...section.rows].flatMap(([id, row]) => {
        const items = row.cells
          .get(column)
          ?.items.filter((item) => item.closeReason !== 'completed')
        return items?.length ? [{ id, name: row.name, items }] : []
      })
    : []
  const last = Math.ceil(section.columns.size / width) - 1
  const start = Math.min(page, last) * width
  const columns = [...section.columns].slice(start, start + width)
  return (
    <article className="min-w-0 rounded-lg border">
      <h3 className="p-3 font-semibold">{section.name}</h3>
      {last > 0 && (
        <div className="flex items-center gap-2 p-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!start}
            onClick={() => setPage(start / width - 1)}
          >
            {m.matrix_prev()}
          </Button>
          {start + 1}–{start + columns.length} / {section.columns.size}
          <Button
            variant="outline"
            size="sm"
            disabled={page >= last}
            onClick={() => setPage(page + 1)}
          >
            {m.matrix_next()}
          </Button>
        </div>
      )}
      <details className="px-3 pb-3 text-sm">
        <summary className="cursor-pointer">{m.matrix_question()}</summary>
        <NativeSelect
          aria-label={m.matrix_choose()}
          className="my-2 w-full"
          value={section.columns.has(column) ? column : ''}
          onChange={(event) => selectColumn(event.target.value)}
        >
          <option value="">{m.matrix_choose()}</option>
          {[...section.columns].map(([key, title], index) => (
            <option key={key} value={key}>
              {index + 1} · {title}
            </option>
          ))}
        </NativeSelect>
        {section.columns.has(column) &&
          (incomplete.length ? (
            <ul className="grid gap-2">
              {incomplete.map(({ id, name, items }) => (
                <li key={id}>
                  <strong>
                    {name} · {items.length}
                  </strong>
                  {items.map((item) => (
                    <div key={item.id} className="underline">
                      #{item.number} {renderItem(item)}
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          ) : (
            <p role="status">{m.matrix_none()}</p>
          ))}
      </details>
      <Table aria-label={section.name}>
        <TableHeader>
          <TableRow>
            <TableHead scope="col" className="sticky left-0 z-10 bg-background">
              {m.matrix_label()}
            </TableHead>
            {columns.map(([key, title], i) => (
              <TableHead key={key} scope="col" title={key} className="max-w-48 truncate">
                {start + i + 1} · {title}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...section.rows].map(([id, row]) => (
            <TableRow key={id}>
              <TableHead scope="row" className="sticky left-0 z-10 max-w-36 bg-background py-2">
                <div className="truncate" title={row.name}>
                  {row.name}
                </div>
                <small>
                  {row.completed} / {row.total}
                </small>
              </TableHead>
              {columns.map(([key]) => {
                const cell = row.cells.get(key)
                return (
                  <TableCell key={key} className="align-top">
                    {cell ? (
                      <details>
                        <summary
                          title={m.matrix_details()}
                          className={
                            cell.completed === cell.items.length
                              ? 'cursor-pointer rounded-md bg-emerald-100 px-2 py-1 text-emerald-900'
                              : 'cursor-pointer rounded-md bg-muted px-2 py-1'
                          }
                        >
                          {cell.completed} / {cell.items.length}
                        </summary>
                        <ul className="mt-2 grid w-48 gap-2 whitespace-normal break-words">
                          {cell.items.map((item) => (
                            <li key={item.id}>
                              <span className="text-xs text-muted-foreground">
                                #{item.number} ·{' '}
                                {item.closeReason === 'completed'
                                  ? '✓'
                                  : item.closeReason === null
                                    ? '○'
                                    : m.matrix_other()}
                              </span>
                              <div className="underline">{renderItem(item)}</div>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      '—'
                    )}
                  </TableCell>
                )
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </article>
  )
}

export function ProjectMatrixView({
  graphScope,
  items,
  view,
  renderItem,
}: {
  graphScope: GraphScope
  items: Array<ProjectItem>
  view: ProjectViewSummary
  renderItem: Render
}) {
  const [exploring, expand] = useState(false)
  const matrix = workMatrix(selectProjectItems(items, view))
  return (
    <section aria-label={view.name} className="grid min-w-0 gap-3">
      <h2>{view.name}</h2>
      <div className="rounded-lg border p-3">
        <p className="text-xs text-muted-foreground">{m.matrix_progress()}</p>
        <strong className="text-xl tabular-nums">
          {matrix.completed} / {matrix.total}
          {matrix.total > 0 &&
            ' · ' + Math.round((matrix.completed / matrix.total) * 1000) / 10 + '%'}
        </strong>
        <p className="text-sm text-muted-foreground">{m.matrix_help()}</p>
      </div>
      <details
        className="min-w-0 rounded-lg border p-3"
        onToggle={(event) => expand(event.currentTarget.open)}
      >
        <summary className="cursor-pointer font-semibold">{m.explore_work()}</summary>
        {exploring && <WorkExplorer scope={graphScope} viewId={view.id} renderItem={renderItem} />}
      </details>
      {[...matrix.sections].map(([id, section]) => (
        <MatrixSection key={id} section={section} renderItem={renderItem} />
      ))}
      {matrix.unmapped.length > 0 && (
        <details className="rounded-lg border p-3">
          <summary className="cursor-pointer">
            {m.matrix_unmapped()} ({matrix.unmapped.length})
          </summary>
          <ul className="grid gap-2 py-2">
            {matrix.unmapped.map((item) => (
              <li key={item.id} className="underline">
                {renderItem(item)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
