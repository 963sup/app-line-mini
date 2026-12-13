import * as m from '@/app/i18n/generated/messages.js'
import {
  versionGraph,
  commitParents,
  type VersionView,
} from '../../../../contexts/repository/contracts/client.ts'

/** Small, bounded SVG graph with real edges and an accessible textual representation. */
export function VersionNetwork({ view }: { view: VersionView }) {
  if (!view.defaultBranch) return null
  const graph = versionGraph(view.commits, view.branches, view.defaultBranch)
  if (!graph) return <p role="alert">{m.incomplete_version_lineage()}</p>
  const byId = new Map(graph.nodes.map((node) => [node.commit.id, node]))
  const x = (lane: number) => 18 + lane * 20
  const y = (row: number) => 18 + row * 34
  const width = 36 + (graph.lanes - 1) * 20
  const color = (lane: number) => ['#238636', '#0969da', '#bf8700', '#8250df', '#cf222e'][lane % 5]
  return (
    <section className="grid min-w-0 gap-2">
      <h3 className="font-semibold">Commit ancestry</h3>
      <p className="text-xs text-muted-foreground">{m.dag_description()}</p>
      <div className="max-w-full overflow-x-auto rounded-lg border">
        <div className="flex min-w-[300px] items-start gap-2 p-2">
          <svg
            role="img"
            aria-label="Commit DAG"
            width={width}
            height={graph.nodes.length * 34 + 4}
            viewBox={`0 0 ${width} ${graph.nodes.length * 34 + 4}`}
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
                  d={`M${x(parent.lane)} ${y(parent.row)} V${y(child.row) - 12} Q${x(parent.lane)} ${y(child.row)} ${x(child.lane)} ${y(child.row)}`}
                  stroke={color(child.lane)}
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
                r="4.5"
                fill={color(node.lane)}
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
                className="flex h-[34px] min-w-0 items-center gap-1 border-b text-xs"
                title={node.commit.message}
              >
                <span className="shrink-0 font-mono">{node.commit.id.slice(0, 8)}</span>
                <span className="min-w-0 flex-1 truncate">{node.commit.message}</span>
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
                  {commitParents(node.commit).join(', ') || 'root'}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <details>
        <summary className="cursor-pointer text-sm">{m.complete_commit_relationships()}</summary>
        <ol className="grid gap-1 text-xs">
          {graph.nodes.map(({ commit }) => (
            <li key={commit.id} className="break-all">
              {commit.id.slice(0, 8)} ←{' '}
              {commitParents(commit)
                .map((id) => id.slice(0, 8))
                .join(', ') || 'root'}{' '}
              · {commit.message}
            </li>
          ))}
        </ol>
      </details>
    </section>
  )
}
