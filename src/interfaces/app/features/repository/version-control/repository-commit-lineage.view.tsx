import { NativeSelect } from '@/interfaces/shadcn/components/ui/native-select'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useVersions } from './repository-version-queries.model'
import {
  commitParents,
  reachableVersionHistory,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type {
  VersionScope,
  VersionView,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

function history(view: VersionView) {
  const id = view.branches.find((b) => b.name === view.defaultBranch)?.headCommitId
  return id ? reachableVersionHistory(view.commits, id) : undefined
}

type Props = {
  scope: VersionScope
  view: VersionView
  renderRepository: (owner: string, id: string, label: string) => ReactNode
  trail: Array<string>
}

export function Lineage({ scope, view, renderRepository, trail }: Props) {
  const [id, select] = useState('')
  const choices = [
    ...(view.upstream ? [{ ...view.upstream, name: m.insight_upstream() }] : []),
    ...view.forks,
  ].filter((r) => !trail.includes(r.repositoryId))
  const next = choices.find((r) => r.repositoryId === id)
  if (!choices.length || trail.length > 4) return null
  return (
    <div className="grid min-w-0 gap-2 border-s ps-3">
      <label className="grid gap-1 text-sm">
        {m.compare_lineage()}
        <NativeSelect
          className="min-w-0 max-w-full"
          value={next?.repositoryId ?? ''}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">—</option>
          {choices.map((r) => (
            <option key={r.repositoryId} value={r.repositoryId}>
              {r.ownerId} / {r.name}
            </option>
          ))}
        </NativeSelect>
      </label>
      {next && (
        <Compared
          key={id}
          scope={{ subject: scope.subject, ownerId: next.ownerId, repositoryId: id }}
          view={view}
          renderRepository={renderRepository}
          trail={[...trail, id]}
        />
      )}
    </div>
  )
}
function Compared({ scope, view, renderRepository, trail }: Props) {
  const query = useVersions(scope)
  if (query.isFetching) return <p role="status">{m.loading_version_history()}</p>
  if (!query.data) return <p role="alert">{m.incomplete_version_history()}</p>
  const other = query.data
  const left = history(view),
    right = history(other)
  const a = new Set(left?.map((c) => c.id)),
    b = new Set(right?.map((c) => c.id))
  const common = left?.filter((c) => b.has(c.id)) ?? []
  const parents = new Set(common.flatMap((c) => [...commitParents(c)]))
  const bases = common.filter((c) => !parents.has(c.id))
  const timeline = [
    ...(left ?? []).filter((c) => !b.has(c.id)).map((c) => ({ c, label: m.line_local() })),
    ...(right ?? []).filter((c) => !a.has(c.id)).map((c) => ({ c, label: m.line_remote() })),
  ].sort(
    (selectedA, selectedB) =>
      selectedB.c.committedAt - selectedA.c.committedAt ||
      selectedA.c.id.localeCompare(selectedB.c.id),
  )
  return (
    <div className="grid min-w-0 gap-2 text-sm">
      {renderRepository(
        scope.ownerId,
        scope.repositoryId,
        scope.ownerId + ' / ' + scope.repositoryId,
      )}
      {bases.length ? (
        <>
          <p className="break-all">
            {view.defaultBranch} → {other.defaultBranch} · {m.line_ahead()} {a.size - common.length}{' '}
            · {m.line_behind()} {b.size - common.length}
          </p>
          <p className="break-all">
            {m.line_base()} · {bases.map((c) => c.id.slice(0, 8)).join(', ')}
          </p>
          <details>
            <summary>
              {m.line_timeline()} · {timeline.length}
            </summary>
            <ol className="divide-y">
              {timeline.map(({ c, label }) => (
                <li className="break-all py-2" key={c.id}>
                  {new Date(c.committedAt).toISOString()} · {label} · {c.id.slice(0, 8)} ·{' '}
                  {c.message}
                </li>
              ))}
            </ol>
          </details>
        </>
      ) : (
        <p>{m.incomplete_version_history()}</p>
      )}
      <Lineage scope={scope} view={other} renderRepository={renderRepository} trail={trail} />
    </div>
  )
}
