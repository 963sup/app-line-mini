import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useProjectItemChange } from './project-change-project-item.model'
import type { ProjectScope } from '../project-query-keys.model'

export function RemoveProjectIssue({
  subject,
  ownerId,
  projectId,
  itemId,
  onRemoved,
}: ProjectScope & {
  itemId: string
  onRemoved: () => void
}) {
  const removal = useProjectItemChange(subject, ownerId, onRemoved)
  return (
    <>
      <Button
        variant="outline"
        disabled={removal.isPending}
        onClick={() => removal.mutate({ action: 'remove', projectId, itemId })}
      >
        {m.unlink_issue_collection()}
      </Button>
      {removal.isError && <p role="alert">{failureText(removal.error)}</p>}
    </>
  )
}
