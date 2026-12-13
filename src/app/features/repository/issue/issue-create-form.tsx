import * as m from '@/app/i18n/generated/messages.js'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field'
import { MarkdownField } from '../markdown-field'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { useId, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useStore } from '@tanstack/react-form'
import { repositoryKeys } from '../query-keys'
import { writeIssue } from './issue-queries'

export function IssueCreateForm({
  subject,
  ownerId,
  repositoryId,
  renderMentionPicker,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  renderMentionPicker?: (insert: (id: string) => void) => ReactNode
}) {
  const client = useQueryClient()
  const queryKey = repositoryKeys.issues(subject, ownerId, repositoryId)
  const [createOpen, setCreateOpen] = useState(false)
  const createTrigger = useRef<HTMLButtonElement>(null)
  const draftId = useId()
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const create = useMutation({
    mutationFn: (draft: { requestId: string; title: string; body: string }) =>
      writeIssue(subject, ownerId, repositoryId, {
        action: 'create',
        ...draft,
      }),
    onSuccess: async () => {
      draft.reset()
      setCreateOpen(false)
      createTrigger.current?.focus()
      setRequestId(crypto.randomUUID())
      await client.invalidateQueries({ queryKey })
    },
  })
  const draft = useForm({
    defaultValues: { title: '', body: '' },
    onSubmit: ({ value }) => {
      if (value.title.trim() && !create.isPending)
        create.mutate({ ...value, title: value.title.trim(), requestId })
    },
  })
  const { title, body } = useStore(draft.store, (state) => state.values)
  function editDraft(field: 'title' | 'body', value: string) {
    if (create.isPending) return
    if (create.isError) setRequestId(crypto.randomUUID())
    create.reset()
    draft.setFieldValue(field, value)
  }
  return (
    <Collapsible open={createOpen} onOpenChange={setCreateOpen} className="issue-create">
      <CollapsibleTrigger
        render={
          <Button size="sm" variant="outline" ref={createTrigger} className="ms-auto flex w-fit" />
        }
      >
        New issue
      </CollapsibleTrigger>
      <CollapsibleContent keepMounted className="mt-3">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void draft.handleSubmit()
          }}
        >
          <FieldGroup className="gap-2">
            <Field>
              <FieldLabel htmlFor={draftId + '-title'}>{m.issue_title()}</FieldLabel>
              <Input
                id={draftId + '-title'}
                value={title}
                required
                maxLength={512}
                disabled={create.isPending}
                onChange={(event) => editDraft('title', event.target.value)}
              />
            </Field>
            <Field>
              <MarkdownField
                id={draftId + '-body'}
                label={m.issue_content()}
                value={body}
                required={false}
                disabled={create.isPending}
                renderMentionPicker={renderMentionPicker}
                onValueChange={(value) => editDraft('body', value)}
              />
            </Field>
            <Button
              size="sm"
              variant="default"
              className="w-fit"
              type="submit"
              disabled={create.isPending || !title.trim()}
            >
              {m.create_issue()}
            </Button>
            {create.isError && (
              <FieldError>
                {failureText(create.error)} {m.can_retry_same_request()}
              </FieldError>
            )}
          </FieldGroup>
        </form>
      </CollapsibleContent>
    </Collapsible>
  )
}
