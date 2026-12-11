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
