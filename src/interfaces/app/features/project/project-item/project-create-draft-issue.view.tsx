import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/create-draft-issue.functions'
import { projectKeys } from '../project-query-keys.model'
import type { ProjectScope } from '../project-query-keys.model'

export function CreateDraftIssue({
  subject,
  ownerId,
  projectId,
  onCreated,
}: ProjectScope & {
  onCreated: (id: string) => void
}) {
  const [title, setTitle] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async () => {
      const result = await run({ data: { subject, projectId, title, requestId } })
      if (result.status !== 'ok') throw result
      return result.itemId
    },
    onSuccess: async (id) => {
      setTitle('')
      setRequestId(crypto.randomUUID())
      await refreshFamilies(cache, [projectKeys.list(subject, ownerId)])
      onCreated(id)
    },
  })
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate()
      }}
    >
      <Plus className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <label className="min-w-36 flex-1">
        <span className="sr-only">{m.draft_title()}</span>
        <Input
          placeholder={m.add_item_draft_title()}
          required
          maxLength={512}
          value={title}
          disabled={mutation.isPending}
          onChange={(e) => {
            setTitle(e.target.value)
            if (mutation.isError) {
              mutation.reset()
              setRequestId(crypto.randomUUID())
            }
          }}
        />
      </label>
      <Button size="sm" disabled={mutation.isPending || !title.trim()} type="submit">
        {m.create_draft()}
      </Button>
      {mutation.isError && (
        <p role="alert" className="basis-full">
          {failureText(mutation.error)}
        </p>
      )}
    </form>
  )
}
