import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { CircleCheck, CircleDot, CircleSlash } from 'lucide-react'
import type {
  CloseReason,
  Issue,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'

export const issueCloseLabels = {
  completed: msg.issue_completed,
  not_planned: msg.issue_not_planned,
  duplicate: msg.duplicate,
} satisfies Record<CloseReason, () => string>

export function issueStateLabel(reason: Issue['closeReason']) {
  return reason ? issueCloseLabels[reason]() : msg.open()
}
export function IssueStateIcon({ reason }: { reason: Issue['closeReason'] }) {
  const Icon = !reason ? CircleDot : reason === 'completed' ? CircleCheck : CircleSlash
  return (
    <Icon
      aria-hidden="true"
      className={
        !reason
          ? 'size-4 shrink-0 text-green-700 dark:text-green-400'
          : reason === 'completed'
            ? 'size-4 shrink-0 text-purple-600 dark:text-purple-400'
            : 'size-4 shrink-0 text-muted-foreground'
      }
    />
  )
}
