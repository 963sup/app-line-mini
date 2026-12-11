import { Button } from '@/shadcn/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import type { CommentRevision } from '../../../contexts/repository/contracts/client'
import { RepositoryMarkdown } from './repository-markdown'

/** Show actual previous versions; older unrecorded or expired revisions are explicitly unknown. */
export function CommentHistory({
  version = 1,
  history = [],
}: {
  version?: number
  history?: CommentRevision[]
}) {
  if (version <= 1) return null
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
        編輯歷史
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-2 border-s ps-3">
        {version - 1 > history.length && (
          <p className="text-xs text-muted-foreground">較早版本未保存；最多保留最近 20 個修訂。</p>
        )}
        {history
          .slice()
          .reverse()
          .map((revision) => (
            <section
              key={revision.version}
              aria-label={'留言版本 ' + revision.version}
              className="grid gap-1"
            >
              <p className="text-xs">
                版本 {revision.version} · {revision.replacedBy} · 替換於{' '}
                {new Date(revision.replacedAt).toLocaleString('zh-TW')}
              </p>
              <RepositoryMarkdown
                label={'版本 ' + revision.version + ' 本文'}
                content={revision.body}
              />
            </section>
          ))}
      </CollapsibleContent>
    </Collapsible>
  )
}
