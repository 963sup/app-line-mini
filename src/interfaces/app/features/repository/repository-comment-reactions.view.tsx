import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { commentReactionKinds } from '../../../../contexts/collaboration/contracts/repository-client.api'
import type {
  CommentReaction,
  CommentReactionKind,
} from '../../../../contexts/collaboration/contracts/repository-client.api'

const labels: Record<CommentReactionKind, () => string> = {
  '+1': m.label_like,
  '-1': m.label_disagree,
  laugh: m.label_laugh,
  hooray: m.label_celebrate,
  confused: m.label_confused,
  heart: m.label_love,
  rocket: m.label_rocket,
  eyes: m.label_watch,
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
          const label = labels[kind]()
          const selected = item?.viewerHasReacted ?? false
          return (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              aria-label={label + ' ' + (item?.count ?? 0)}
              aria-pressed={selected}
              disabled={!writable || pending}
              data-operation-id={selected ? operationIds.remove : operationIds.add}
              onClick={() => onChange(kind, selected)}
            >
              {label.split(' ')[0]} {item?.count ?? 0}
            </Button>
          )
        })}
    </div>
  )
}
