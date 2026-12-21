import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Button } from '../../../../shadcn/components/ui/button'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/set-item-archived.functions'
import { useProjectEdit } from '../project/project-edit.model'
import type { ProjectScope } from '../project-query-keys.model'

export function ItemArchiveButton({
  subject,
  ownerId,
  projectId,
  itemId,
  archived,
}: ProjectScope & {
  itemId: string
  archived: boolean
}) {
  const change = useProjectEdit<{ projectId: string; itemId: string; archived: boolean }>(
    { subject, ownerId, projectId },
    run,
  )
  return (
    <div>
      <Button
        disabled={change.isPending}
        onClick={() => change.mutate({ projectId, itemId, archived: !archived })}
      >
        {archived ? msg.restore_item() : msg.archive_item()}
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
