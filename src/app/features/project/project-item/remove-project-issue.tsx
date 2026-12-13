import * as m from '@/app/i18n/generated/messages.js'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import { changeProjectItem } from '../project/project-queries'
import { projectKeys } from '../query-keys'

export function RemoveProjectIssue({
  subject,
  ownerId,
  projectId,
  itemId,
  onRemoved,
}: {
  subject: string
  ownerId: string
  projectId: string
  itemId: string
  onRemoved: () => void
}) {
  const cache = useQueryClient()
  const removal = useMutation({
    mutationFn: () => changeProjectItem({ action: 'remove', projectId, itemId }),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) })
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
