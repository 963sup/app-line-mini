import { StepSuggestions } from './repository-step-suggestions.view'
import type { Issue } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/interfaces/shadcn/components/ui/collapsible'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/interfaces/shadcn/components/ui/field'
import { MarkdownField } from '../repository-markdown-field.view'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useForm, useSelector } from '@tanstack/react-form'
import { useRepository } from '../repository-use-repository.model'

type CreateProps = {
  subject: string
  ownerId: string
  repositoryId: string
  sourceBlock?: Issue['sourceBlock']
  renderHistory?: (number: number) => ReactNode
  initialTitle?: string
  startOpen?: boolean
  onConfirmed?: (number: number) => void
  renderMentionPicker?: (insert: (id: string) => void) => ReactNode
}

/** Defer form state for unopened rows in long documents. */
export function IssueCreateForm(props: CreateProps) {
  const [mounted, setMounted] = useState(!props.sourceBlock)
  if (!mounted)
    return (
      <Button type="button" size="sm" variant="outline" onClick={() => setMounted(true)}>
        {m.create_issue()}
      </Button>
    )
  return <CreateDraft {...props} />
}
function CreateDraft({
  subject,
  ownerId,
  repositoryId,
  renderMentionPicker,
  sourceBlock,
  renderHistory,
  initialTitle = '',
  startOpen,
  onConfirmed,
}: CreateProps) {
  const repository = useRepository()
  const [createOpen, setCreateOpen] = useState(!!sourceBlock || !!startOpen)
  const createTrigger = useRef<HTMLButtonElement>(null)
  const draftId = useId()
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const create = repository.useCommand('issue.create', {
    mutationFn: (draft: { requestId: string; title: string; body: string }) =>
      repository.execute(
        repository.commands.issue,
        { subject, ownerId, repositoryId },
        {
          action: 'create',
          ...draft,
          ...(sourceBlock ? { sourceBlock } : {}),
        },
      ),
    onSuccess: (result) => {
      if ('issue' in result) onConfirmed?.(result.issue.number)
      draft.reset()
      setCreateOpen(false)
      createTrigger.current?.focus()
      setRequestId(crypto.randomUUID())
    },
  })
  const draft = useForm({
    defaultValues: { title: initialTitle, body: '' },
    onSubmit: ({ value }) => {
      if (value.title.trim() && !create.isPending)
        create.mutate({ ...value, title: value.title.trim(), requestId })
    },
  })
  const { title, body } = useSelector(draft.store, (state) => state.values)
  function editDraft(field: 'title' | 'body', value: string) {
    if (create.isPending) return
    if (create.isError) setRequestId(crypto.randomUUID())
    create.reset()
    draft.setFieldValue(field, value)
  }
  return (
    <Collapsible
      open={createOpen}
      onOpenChange={setCreateOpen}
      className="issue-create min-w-0 data-open:basis-full"
    >
      <CollapsibleTrigger
        render={
          <Button size="sm" variant="outline" ref={createTrigger} className="ms-auto flex w-fit" />
        }
      >
        {m.create_issue()}
      </CollapsibleTrigger>
      <CollapsibleContent keepMounted className="mt-3">
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void draft.handleSubmit()
          }}
        >
          {sourceBlock && createOpen && (
            <StepSuggestions
              scope={{ subject, ownerId, repositoryId }}
              source={sourceBlock}
              renderHistory={renderHistory}
              disabled={create.isPending}
              adopt={(step) => editDraft('title', step)}
            />
          )}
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
