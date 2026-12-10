import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { useId, useRef, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm, useStore } from '@tanstack/react-form'
import { repositoryKeys } from '../query-keys'
import { writeIssue } from './issue-queries'
import { appendMention } from './issue-mention'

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
      <CollapsibleTrigger render={<Button ref={createTrigger} className="ms-auto flex w-fit" />}>
        New issue
      </CollapsibleTrigger>
      <CollapsibleContent keepMounted className="mt-3">
        {renderMentionPicker?.((id) => editDraft('body', appendMention(body, id)))}
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void draft.handleSubmit()
          }}
        >
          <FieldGroup className="gap-2">
            <Field>
              <FieldLabel htmlFor={draftId + '-title'}>Issue 標題</FieldLabel>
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
              <FieldLabel htmlFor={draftId + '-body'}>Issue 內容</FieldLabel>
              <Textarea
                id={draftId + '-body'}
                value={body}
                disabled={create.isPending}
                maxLength={8192}
                onChange={(event) => editDraft('body', event.target.value)}
              />
            </Field>
            <Button className="w-fit" type="submit" disabled={create.isPending || !title.trim()}>
              建立 Issue
            </Button>
            {create.isError && (
              <FieldError>{failureText(create.error)} 可重試同一筆請求。</FieldError>
            )}
          </FieldGroup>
        </form>
      </CollapsibleContent>
    </Collapsible>
  )
}
