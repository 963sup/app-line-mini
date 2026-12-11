import { lazy, Suspense, type ReactNode } from 'react'
import { ToolsCatalog, type ToolGroup } from './tools-catalog-page'
import type { PlaygroundSession } from './playground-types'

export type { ToolGroup } from './tools-catalog-page'

const LocalToolsCatalog = __FIREBASE_LOCAL__
  ? lazy(() =>
      import('./playground-resources-page').then(({ LocalToolsCatalog }) => ({
        default: LocalToolsCatalog,
      })),
    )
  : null

export function ToolsPage({
  demoLink,
  groups,
  local,
}: {
  demoLink?: ReactNode
  groups: readonly ToolGroup[]
  local?: PlaygroundSession
}) {
  if (LocalToolsCatalog && local)
    return (
      <Suspense fallback={<p role="status">載入業務工具…</p>}>
        <LocalToolsCatalog
          key={local.account.id}
          demoLink={demoLink}
          groups={groups}
          session={local}
        />
      </Suspense>
    )
  return <ToolsCatalog demoLink={demoLink} groups={groups} />
}

const RepositoryBusinessOperations = lazy(() =>
  import('../../workflows/tools').then(({ RepositoryBusinessOperations }) => ({
    default: RepositoryBusinessOperations,
  })),
)

/** Opens actual source operations inside the resource card after the user selects the scope. */
export function RepositoryOperationsPlayground({
  subject,
  owners,
  defaultOwner,
  kind,
}: {
  subject: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  kind: 'event' | 'reminder' | 'announcement' | 'expense'
}) {
  return (
    <details className="rounded-md border p-2">
      <summary className="cursor-pointer">選擇資源並操作</summary>
      <Suspense fallback={<p role="status">載入來源操作…</p>}>
        <RepositoryBusinessOperations
          subject={subject}
          owners={owners}
          defaultOwner={defaultOwner}
          kind={kind}
        />
      </Suspense>
    </details>
  )
}
