import { UserName } from '@/interfaces/app/query/query-user-name.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { formatDateTime, formatNumber } from '@/interfaces/app/i18n/i18n-formatting.model'
import {
  commitParents,
  versionGraph,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { VersionView } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

/** Small, bounded SVG graph with real edges and an accessible textual representation. */
export function VersionNetwork({ view }: { view: VersionView }) {
  const [selected, setSelected] = useState<string>()
  const [zoom, setZoom] = useState(100)
  if (!view.defaultBranch) return null
  const graph = versionGraph(view.commits, view.branches, view.defaultBranch)
  if (!graph) return <p role="alert">{m.incomplete_version_lineage()}</p>
  if (!graph.nodes.length) return <p>{m.no_commits_yet()}</p>
  const byId = new Map(graph.nodes.map((node) => [node.commit.id, node]))
  const scale = zoom / 100
  const rowHeight = 34 * scale
  const x = (lane: number) => (18 + lane * 20) * scale
  const y = (row: number) => 18 * scale + row * rowHeight
  const width = (36 + (graph.lanes - 1) * 20) * scale
  const height = graph.nodes.length * rowHeight + 4
  const active = selected ? byId.get(selected) : undefined
  const stroke = (lane: number) =>
    [
      'stroke-emerald-600 dark:stroke-emerald-400',
      'stroke-blue-600 dark:stroke-blue-400',
      'stroke-amber-600 dark:stroke-amber-400',
      'stroke-violet-600 dark:stroke-violet-400',
      'stroke-rose-600 dark:stroke-rose-400',
    ][lane % 5]
  const fill = (lane: number) =>
    [
      'fill-emerald-600 dark:fill-emerald-400',
      'fill-blue-600 dark:fill-blue-400',
      'fill-amber-600 dark:fill-amber-400',
      'fill-violet-600 dark:fill-violet-400',
      'fill-rose-600 dark:fill-rose-400',
    ][lane % 5]
  return (
    <section className="grid min-w-0 gap-2">
      <h3 className="font-semibold">{m.insight_commit_ancestry()}</h3>
      <p className="text-xs text-muted-foreground">{m.dag_description()}</p>
      <label className="flex flex-wrap items-center gap-3 text-sm">
        {m.insight_zoom()}
        <input
          type="range"
          min={75}
          max={150}
          step={25}
          value={zoom}
          onChange={(event) => setZoom(event.currentTarget.valueAsNumber)}
          aria-valuetext={formatNumber(zoom / 100, { style: 'percent' })}
        />
        <span>{formatNumber(zoom / 100, { style: 'percent' })}</span>
      </label>
      <div
        className="max-h-[28rem] max-w-full overflow-auto rounded-lg border"
        tabIndex={0}
        role="region"
        aria-label={m.insight_commit_dag()}
      >
        <div className="flex min-w-[300px] items-start gap-2 p-2">
          <svg
            role="img"
            aria-label={m.insight_commit_dag()}
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="shrink-0"
          >
            {graph.edges.map((edge) => {
              const child = byId.get(edge.from)!
              const parent = byId.get(edge.to)!
              return (
                <path
                  key={edge.from + ':' + edge.to}
                  data-parent={edge.to}
                  data-child={edge.from}
                  d={`M${x(parent.lane)} ${y(parent.row)} V${y(child.row) - 12 * scale} Q${x(parent.lane)} ${y(child.row)} ${x(child.lane)} ${y(child.row)}`}
                  className={stroke(child.lane)}
                  strokeWidth="2"
                  fill="none"
                />
              )
            })}
            {graph.nodes.map((node) => (
              <circle
                key={node.commit.id}
                cx={x(node.lane)}
                cy={y(node.row)}
                r={node.commit.id === selected ? 6 * scale : 4.5 * scale}
                className={fill(node.lane)}
                stroke="currentColor"
                strokeWidth=".5"
              >
                <title>
                  {node.commit.id} · {node.commit.message}
                </title>
              </circle>
            ))}
          </svg>
          <ol className="min-w-0 flex-1">
            {graph.nodes.map((node) => (
              <li
                key={node.commit.id}
                className="flex min-w-0 items-center gap-1 border-b text-xs"
                style={{ height: rowHeight }}
                title={node.commit.message}
              >
                <button
                  type="button"
                  aria-label={m.insight_select_commit({ id: node.commit.id.slice(0, 8) })}
                  aria-pressed={selected === node.commit.id}
                  onClick={() => setSelected(node.commit.id)}
                  className="shrink-0 rounded-sm px-1 font-mono text-primary underline focus-visible:outline-2"
                >
                  {node.commit.id.slice(0, 8)}
                </button>
                <span className="min-w-0 flex-1 truncate">{node.commit.message}</span>
                <time
                  className="hidden shrink-0 text-xs text-muted-foreground sm:block"
                  dateTime={new Date(node.commit.committedAt).toISOString()}
                >
                  {new Date(node.commit.committedAt).toISOString().slice(0, 10)}
                </time>
                {node.branches.length > 0 && (
                  <span
                    className="max-w-28 truncate rounded border px-1 text-xs"
                    title={node.branches.join(', ')}
                  >
                    {node.branches.join(', ')}
                  </span>
                )}
                <span className="sr-only">
                  {m.parent_commit()}
                  {commitParents(node.commit).join(', ') || m.insight_root_commit()}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      {active && (
        <section aria-label={m.insight_selected_commit()} className="grid gap-1 ui-panel">
          <h4 className="font-medium">{m.insight_selected_commit()}</h4>
          <code className="break-all text-xs">{active.commit.id}</code>
          <p className="break-words">{active.commit.message}</p>
          <p className="break-all text-sm text-muted-foreground">
            {m.author()}: <UserName id={active.commit.authorId} /> ·{' '}
            {formatDateTime(active.commit.committedAt, {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: 'UTC',
            })}{' '}
            UTC
          </p>
          {[
            {
              label: m.parent_commit(),
              ids: commitParents(active.commit),
              empty: m.insight_root_commit(),
            },
            {
              label: m.network_children(),
              ids: graph.edges
                .filter((edge) => edge.to === active.commit.id)
                .map((edge) => edge.from),
              empty: m.network_tip(),
            },
          ].map(({ label, ids, empty }) => (
            <div
              key={label}
              role="group"
              aria-label={label}
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              <span>{label}</span>
              {ids.length
                ? ids.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="break-all font-mono text-xs text-primary underline"
                      onClick={() => setSelected(id)}
                    >
                      {id}
                    </button>
                  ))
                : empty}
            </div>
          ))}
        </section>
      )}
      <details>
        <summary className="cursor-pointer text-sm">{m.complete_commit_relationships()}</summary>
        <ol className="grid gap-1 text-xs">
          {graph.nodes.map(({ commit }) => (
            <li key={commit.id} className="break-all">
              {commit.id.slice(0, 8)} ←{' '}
              {commitParents(commit)
                .map((id) => id.slice(0, 8))
                .join(', ') || m.insight_root_commit()}{' '}
              · {commit.message}
            </li>
          ))}
        </ol>
      </details>
    </section>
  )
}
