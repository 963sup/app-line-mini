import { useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { referenceKey } from '../../../../contexts/repository/contracts/client.ts'
import type { VersionScope } from '../../../../contexts/repository/contracts/client.ts'
import { useVersions } from './version-queries'
import { indexSnapshot } from './block-editor'

/** Resolve links on demand from readable branch heads. Never retarget references from a fork. */
export function IssueSources({
  scope,
  number,
  render,
}: {
  scope: VersionScope
  number: number
  render: (branch: string, hash: string, label: string) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const query = useVersions(scope, open)
  const key = referenceKey({ kind: 'issue', id: String(number), repositoryId: scope.repositoryId })
  const links: Array<ReactNode> = []
  if (open && query.isSuccess && !query.isFetching) {
    const view = query.data
    const heads = new Map(view.commits.map((commit) => [commit.id, commit.snapshot]))
    const snapshots = new Map<string, ReturnType<typeof indexSnapshot>['incoming']>()
    for (const branch of view.branches) {
      const id = branch.headCommitId
      if (!id) continue
      let incoming = snapshots.get(id)
      if (!incoming) {
        incoming = indexSnapshot(heads.get(id) ?? [], scope.repositoryId).incoming
        snapshots.set(id, incoming)
      }
      for (const { hash, label } of incoming.get(key) ?? []) {
        links.push(
          <li key={JSON.stringify([branch.name, hash])}>
            {render(branch.name, hash, branch.name + ' · ' + label)}
          </li>,
        )
      }
    }
  }
  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)} className="text-sm">
      <summary className="cursor-pointer">{m.block_backlinks()}</summary>
      {open &&
        (query.isError ? (
          <p role="alert">{m.issue_sources_failed()}</p>
        ) : query.isPending || query.isFetching ? (
          <p role="status">{m.loading_version_control()}</p>
        ) : links.length ? (
          <ul>{links}</ul>
        ) : (
          <p>{m.issue_sources_empty()}</p>
        ))}
    </details>
  )
}
