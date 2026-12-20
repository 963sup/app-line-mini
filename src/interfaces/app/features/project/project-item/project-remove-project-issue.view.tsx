import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { changeProjectItem } from './project-change-project-item.model'
import { projectKeys } from '../project-query-keys.model'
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
  const cache = useQueryClient()
  const removal = useMutation({
    mutationFn: () => changeProjectItem({ action: 'remove', projectId, itemId }),
    onSuccess: async () => {
      await refreshFamilies(cache, [projectKeys.list(subject, ownerId)])
      onRemoved()
    },
  })
  return (
    <>
      <Button variant="outline" disabled={removal.isPending} onClick={() => removal.mutate()}>
        {m.unlink_issue_collection()}
      </Button>
      {removal.isError && <p role="alert">{failureText(removal.error)}</p>}
    </>
  )
}
