import { Button } from '@/shadcn/components/ui/button'
import {
  commentReactionKinds,
  type CommentReaction,
  type CommentReactionKind,
} from '../../../contexts/repository/contracts/client'

const labels: Record<CommentReactionKind, string> = {
  '+1': '👍 讚',
  '-1': '👎 不同意',
  laugh: '😄 笑',
  hooray: '🎉 慶祝',
  confused: '😕 困惑',
  heart: '❤️ 喜歡',
  rocket: '🚀 火箭',
  eyes: '👀 關注',
}

/** Shared presentation only; callers bind their source-specific operations and permissions. */
export function CommentReactions({
  reactions,
  writable,
  pending,
  operationIds,
  onChange,
}: {
  reactions?: CommentReaction[]
  writable: boolean
  pending: boolean
  operationIds: { add: string; remove: string }
  onChange: (kind: CommentReactionKind, remove: boolean) => void
}) {
  const current = new Map(reactions?.map((item) => [item.kind, item]))
  return (
    <div role="group" aria-label="留言反應" className="flex flex-wrap gap-1">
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
