import { refreshFamilies } from '../../../query/refresh'
import * as m from '@/app/i18n/generated/messages.js'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { changeProjectItem } from './change-project-item'
import { projectKeys } from '../query-keys'
import type { ProjectScope } from '../query-keys'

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
