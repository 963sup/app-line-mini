import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type {
  DraftChange,
  DraftProjectItem,
} from '../../../../../contexts/collaboration/contracts/project-client.api.ts'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/project/project-item/manage-draft.functions'
import { projectKeys } from '../project-query-keys.model'
import type { ProjectScope } from '../project-query-keys.model'

export function ManageDraft({ item, scope }: { item: DraftProjectItem; scope: ProjectScope }) {
  const [editing, setEditing] = useState(false)
  const [title, setTitle] = useState(item.title)
  const [body, setBody] = useState(item.body ?? '')
  const [confirm, setConfirm] = useState(false)
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (command: DraftChange) => {
      const result = await run({ data: { ...command, subject: scope.subject } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      await refreshFamilies(cache, [projectKeys.list(scope.subject, scope.ownerId)])
      setEditing(false)
      setConfirm(false)
    },
  })
  const target = {
    projectId: scope.projectId,
    itemId: item.id,
    expectedVersion: item.contentVersion ?? 0,
  }
  return (
    <div className="grid gap-2">
      {editing ? (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!mutation.isPending && title.trim())
              mutation.mutate({ action: 'edit', ...target, title: title.trim(), body })
          }}
        >
          <label>
            {m.edit_draft_title()}
            <Input
              required
              value={title}
              maxLength={512}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label>
            {m.draft_body()}
            <Textarea
              value={body}
              maxLength={8192}
              onChange={(event) => setBody(event.target.value)}
            />
          </label>
          <div className="flex gap-2">
            <Button type="submit" disabled={mutation.isPending || !title.trim()}>
              {m.save_draft()}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => setEditing(false)}
            >
              {m.cancel()}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={mutation.isPending || confirm}
            onClick={() => {
              setTitle(item.title)
              setBody(item.body ?? '')
              setEditing(true)
            }}
          >
            {m.label_update_draft()}
          </Button>
          {confirm ? (
            <>
              <Button
                variant="destructive"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate({ action: 'delete', ...target })}
              >
                {m.confirm_delete()}
              </Button>
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setConfirm(false)}
              >
                {m.cancel_delete()}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setConfirm(true)}>
              {m.delete_draft()}
            </Button>
          )}
        </div>
      )}
      {mutation.isError && <p role="alert">{failureText(mutation.error)}</p>}
    </div>
  )
}
