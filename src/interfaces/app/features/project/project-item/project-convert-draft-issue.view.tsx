import { refreshFamilies } from '../../../query/query-refresh.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/convert-draft-issue.functions'
import { projectKeys } from '../project-query-keys.model'
import type { ProjectScope } from '../project-query-keys.model'

export function ConvertDraftIssue({
  subject,
  ownerId,
  projectId,
  itemId,
}: ProjectScope & {
  itemId: string
}) {
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (destination: string) => {
      const url = new URL(destination, location.origin)
      const parts = url.pathname.split('/')
      if (url.origin !== location.origin || parts[1] !== 'repositories' || !parts[2] || !parts[3])
        throw new Error(m.validation_repository_url())
      const result = await run({
        data: { subject, projectId, itemId, repositoryId: decodeURIComponent(parts[3]) },
      })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => refreshFamilies(cache, [projectKeys.list(subject, ownerId)]),
  })
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate(formText(new FormData(e.currentTarget).get('destination')).trim())
      }}
    >
      <label>
        {m.destination_repository_url()}
        <Input name="destination" required />
      </label>
      <Button type="submit" disabled={mutation.isPending}>
        {m.convert_to_issue()}
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}
