import { failureText } from '@/app/feedback/failure-text'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run } from '../../../../routes/functions/project/project-item/create-draft-issue.functions'
import { projectKeys } from '../query-keys'
export function CreateDraftIssue({
  subject,
  ownerId,
  projectId,
  onCreated,
}: {
  subject: string
  ownerId: string
  projectId: string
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
      await cache.invalidateQueries({ queryKey: projectKeys.list(subject, ownerId) })
      onCreated(id)
    },
  })
  return (
    <form
      className="grid max-w-md gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        mutation.mutate()
      }}
    >
      <label>
        草稿標題
        <Input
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
      <Button disabled={mutation.isPending || !title.trim()} type="submit">
        建立草稿
      </Button>
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </form>
  )
}
