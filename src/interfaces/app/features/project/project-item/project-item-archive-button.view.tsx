import { refreshFamilies } from '../../../query/query-refresh.model'
import * as msg from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/set-item-archived.functions'
import { projectKeys } from '../project-query-keys.model'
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
  const cache = useQueryClient(),
    change = useMutation({
      mutationFn: async () => {
        const result = await run({ data: { subject, projectId, itemId, archived: !archived } })
        if (result.status !== 'ok') throw result
      },
      onSuccess: () => refreshFamilies(cache, [projectKeys.list(subject, ownerId)]),
    })
  return (
    <div>
      <Button disabled={change.isPending} onClick={() => change.mutate()}>
        {archived ? msg.restore_item() : msg.archive_item()}
      </Button>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
