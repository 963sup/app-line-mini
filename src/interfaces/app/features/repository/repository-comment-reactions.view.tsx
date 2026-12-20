import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { commentReactionKinds } from '../../../../contexts/collaboration/contracts/repository-client.api'
import type {
  CommentReaction,
  CommentReactionKind,
} from '../../../../contexts/collaboration/contracts/repository-client.api'

const labels: Record<CommentReactionKind, string> = {
  get '+1'() {
    return m.label_like()
  },
  get '-1'() {
    return m.label_disagree()
  },
  get laugh() {
    return m.label_laugh()
  },
  get hooray() {
    return m.label_celebrate()
  },
  get confused() {
    return m.label_confused()
  },
  get heart() {
    return m.label_love()
  },
  get rocket() {
    return m.label_rocket()
  },
  get eyes() {
    return m.label_watch()
  },
}

/** Shared presentation only; callers bind their source-specific operations and permissions. */
export function CommentReactions({
  reactions,
  writable,
  pending,
  operationIds,
  onChange,
}: {
  reactions?: Array<CommentReaction>
  writable: boolean
  pending: boolean
  operationIds: { add: string; remove: string }
  onChange: (kind: CommentReactionKind, remove: boolean) => void
}) {
  const current = new Map(reactions?.map((item) => [item.kind, item]))
  return (
    <div role="group" aria-label={m.comment_reactions()} className="flex flex-wrap gap-1">
      {commentReactionKinds
        .filter((kind) => writable || current.has(kind))
        .map((kind) => {
          const item = current.get(kind)
          const selected = item?.viewerHasReacted ?? false
          return (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              aria-label={labels[kind] + ' ' + (item?.count ?? 0)}
              aria-pressed={selected}
              disabled={!writable || pending}
              data-operation-id={selected ? operationIds.remove : operationIds.add}
              onClick={() => onChange(kind, selected)}
            >
              {labels[kind].split(' ')[0]} {item?.count ?? 0}
            </Button>
          )
        })}
    </div>
  )
}
