import { lazy, Suspense, useState, type ComponentProps, type ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { RepositoryFiles } from '../../features/content/file'
import { RepositoryOperationScope, type RepositorySelection } from '../../workflows/repository'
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

type ScopeProps = Pick<
  ComponentProps<typeof RepositoryOperationScope>,
  'subject' | 'owners' | 'defaultOwner'
>

export function FileTool(props: ScopeProps) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? '收起操作' : '直接操作'}
      </Button>
      {open && (
        <RepositoryOperationScope
          {...props}
          render={(selection) => <FileOperations selection={selection} />}
        />
      )}
    </>
  )
}

function FileOperations({ selection }: { selection: RepositorySelection }) {
  const [fileId, setFileId] = useState<string>()
  return (
    <div className="grid gap-2">
      {fileId && (
        <Button variant="outline" onClick={() => setFileId(undefined)}>
          返回檔案清單
        </Button>
      )}
      <RepositoryFiles
        key={fileId ?? 'list'}
        scope={{ subject: selection.subject, repositoryId: selection.repositoryId }}
        fileId={fileId}
        canWrite={selection.canWrite}
        renderFile={(id, title) => (
          <Button variant="link" onClick={() => setFileId(id)}>
            {title}
          </Button>
        )}
      />
    </div>
  )
}
