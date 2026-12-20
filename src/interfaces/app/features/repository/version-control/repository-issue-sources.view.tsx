import { useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { referenceKey } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type {
  Issue,
  VersionScope,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { useVersions } from './repository-version-queries.model'
import { indexSnapshot } from './repository-block-editor.view'

/** Resolve links on demand from readable branch heads. Never retarget references from a fork. */
export function IssueSources({
  scope,
  number,
  sourceBlock,
  render,
}: {
  scope: VersionScope
  number: number
  sourceBlock?: Issue['sourceBlock']
  render: (branch: string, hash: string, label: string) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const query = useVersions(scope, open)
  const key = referenceKey({ kind: 'issue', id: String(number), repositoryId: scope.repositoryId })
  const links: Array<ReactNode> = []
  if (open && query.isSuccess && !query.isFetching) {
    const view = query.data
    const heads = new Map(view.commits.map((commit) => [commit.id, commit.snapshot]))
    const snapshots = new Map<string, ReturnType<typeof indexSnapshot>>()
    for (const branch of view.branches) {
      const id = branch.headCommitId
      if (!id) continue
      let index = snapshots.get(id)
      if (!index) {
        index = indexSnapshot(heads.get(id) ?? [], scope.repositoryId)
        snapshots.set(id, index)
      }
      const sources = [...(index.incoming.get(key) ?? [])]
      if (sourceBlock?.branch === branch.name) {
        const hash = 'block.' + sourceBlock.documentId + '.' + sourceBlock.blockId
        const label = index.positions.get(sourceBlock.documentId + ':' + sourceBlock.blockId)
        if (label && !sources.some((item) => item.hash === hash)) sources.push({ hash, label })
      }
      for (const { hash, label } of sources) {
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
      {open && sourceBlock && (
        <p className="break-all">
          {sourceBlock.branch} · {sourceBlock.documentId} · {sourceBlock.blockId} @{' '}
          {sourceBlock.commitId}
        </p>
      )}
      {open &&
        (query.isError ? (
          <p role="alert">{m.issue_sources_failed()}</p>
        ) : query.isPending || query.isFetching ? (
          <p role="status">{m.loading_version_control()}</p>
        ) : links.length ? (
          <ul>{links}</ul>
        ) : sourceBlock ? null : (
          <p>{m.issue_sources_empty()}</p>
        ))}
    </details>
  )
}
