import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/interfaces/shadcn/components/ui/collapsible'
import type { CommentRevision } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { RepositoryMarkdown } from './repository-markdown.view'

/** Show actual previous versions; older unrecorded or expired revisions are explicitly unknown. */
export function CommentHistory({
  version = 1,
  history = [],
}: {
  version?: number
  history?: Array<CommentRevision>
}) {
  if (version <= 1) return null
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
        {m.edit_history()}
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-2 border-s ps-3">
        {version - 1 > history.length && (
          <p className="text-xs text-muted-foreground">{m.revision_retention()}</p>
        )}
        {history
          .slice()
          .reverse()
          .map((revision) => (
            <section
              key={revision.version}
              aria-label={m.comment_version({ version: revision.version })}
              className="grid gap-1"
            >
              <p className="text-xs">
                {m.comment_revision_info({
                  version: revision.version,
                  author: revision.replacedBy,
                  date: formatDateTime(revision.replacedAt),
                })}
              </p>
              <RepositoryMarkdown
                label={m.version_body({ version: revision.version })}
                content={revision.body}
              />
            </section>
          ))}
      </CollapsibleContent>
    </Collapsible>
  )
}
