import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/interfaces/shadcn/components/ui/collapsible'
import { commentReactionKinds } from '../../../../contexts/collaboration/contracts/repository-client.api'
import type {
  CommentReaction,
  CommentReactionKind,
  CommentRevision,
} from '../../../../contexts/collaboration/contracts/repository-client.api'
import { RepositoryMarkdown } from './repository-markdown.view'
import { MarkdownField } from './repository-markdown-field.view'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import type { ComponentProps } from 'react'

/** Show actual previous versions; older unrecorded or expired revisions are explicitly unknown. */
export function CommentHistory({
  version = 1,
  history = [],
}: {
  version?: number
  history?: Array<CommentRevision>
}) {
  if (version <= 1) return null
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
        {m.edit_history()}
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-2 border-s ps-3">
        {version - 1 > history.length && (
          <p className="text-xs text-muted-foreground">{m.revision_retention()}</p>
        )}
        {history
          .slice()
          .reverse()
          .map((revision) => (
            <section
              key={revision.version}
              aria-label={m.comment_version({ version: revision.version })}
              className="grid gap-1"
            >
              <p className="text-xs">
                {m.comment_revision_info({
                  version: revision.version,
                  author: revision.replacedBy,
                  date: formatDateTime(revision.replacedAt),
                })}
              </p>
              <RepositoryMarkdown
                label={m.version_body({ version: revision.version })}
                content={revision.body}
              />
            </section>
          ))}
      </CollapsibleContent>
    </Collapsible>
  )
}

const copy = {
  issue: {
    edit: m.edit_delete_issue_comment,
    body: m.edit_issue_comment_content,
    save: m.save_issue_comment,
    remove: m.confirm_delete_issue_comment,
    moderate: m.confirm_moderate_issue_comment,
    operations: {
      update: 'repository.issueComment.update',
      remove: 'repository.issueComment.delete',
      moderate: 'repository.issueComment.moderate',
    },
  },
  discussion: {
    edit: m.edit_delete_discussion_comment,
    body: m.edit_discussion_comment,
    save: m.save_discussion_comment,
    remove: m.confirm_delete_discussion_comment,
    moderate: m.confirm_moderate_discussion_comment,
    operations: {
      update: 'repository.discussionComment.update',
      remove: 'repository.discussionComment.delete',
      moderate: 'repository.discussionComment.moderate',
    },
  },
}

/** Presentation only; source-specific permissions and versioned commands stay with each caller. */
export function ModerateComment({
  kind,
  pending,
  confirm,
}: {
  kind: keyof typeof copy
  pending: boolean
  confirm: () => void
}) {
  const text = copy[kind]
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
        {m.manage_comments()}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Button
          size="sm"
          type="button"
          variant="destructive"
          disabled={pending}
          data-operation-id={text.operations.moderate}
          onClick={confirm}
        >
          {text.moderate()}
        </Button>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** Keep an uncontrolled draft scoped by the caller's comment ID and committed version. */
export function EditComment({
  kind,
  body,
  pending,
  renderMentionPicker,
  save,
  remove,
}: {
  kind: keyof typeof copy
  body: string
  pending: boolean
  renderMentionPicker?: ComponentProps<typeof MarkdownField>['renderMentionPicker']
  save: (body: string) => void
  remove: () => void
}) {
  const text = copy[kind]
  return (
    <Collapsible className="grid gap-2">
      <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
        {text.edit()}
      </CollapsibleTrigger>
      <CollapsibleContent className="grid gap-2">
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            save(formText(new FormData(event.currentTarget).get('body')))
          }}
        >
          <MarkdownField
            label={text.body()}
            name="body"
            defaultValue={body}
            disabled={pending}
            renderMentionPicker={renderMentionPicker}
          />
          <Button
            size="sm"
            variant="default"
            type="submit"
            disabled={pending}
            data-operation-id={text.operations.update}
          >
            {text.save()}
          </Button>
        </form>
        <Button
          size="sm"
          type="button"
          variant="destructive"
          disabled={pending}
          data-operation-id={text.operations.remove}
          onClick={remove}
        >
          {text.remove()}
        </Button>
      </CollapsibleContent>
    </Collapsible>
  )
}

const labels: Record<CommentReactionKind, () => string> = {
  '+1': m.label_like,
  '-1': m.label_disagree,
  laugh: m.label_laugh,
  hooray: m.label_celebrate,
  confused: m.label_confused,
  heart: m.label_love,
  rocket: m.label_rocket,
  eyes: m.label_watch,
}

/** Shared presentation only; callers bind their source-specific operations and permissions. */
export function CommentReactions({
  reactions,
  writable,
  pending,
  operationIds,
  onChange,
}: {
  reactions?: Array<CommentReaction>
  writable: boolean
  pending: boolean
  operationIds: { add: string; remove: string }
  onChange: (kind: CommentReactionKind, remove: boolean) => void
}) {
  const current = new Map(reactions?.map((item) => [item.kind, item]))
  return (
    <div role="group" aria-label={m.comment_reactions()} className="flex flex-wrap gap-1">
      {commentReactionKinds
        .filter((kind) => writable || current.has(kind))
        .map((kind) => {
          const item = current.get(kind)
          const label = labels[kind]()
          const selected = item?.viewerHasReacted ?? false
          return (
            <Button
              key={kind}
              type="button"
              variant="outline"
              size="sm"
              aria-label={label + ' ' + (item?.count ?? 0)}
              aria-pressed={selected}
              disabled={!writable || pending}
              data-operation-id={selected ? operationIds.remove : operationIds.add}
              onClick={() => onChange(kind, selected)}
            >
              {label.split(' ')[0]} {item?.count ?? 0}
            </Button>
          )
        })}
    </div>
  )
}
