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
  CommentChange,
  CommentReactionChange,
  CommentReactionKind,
  CommentRevision,
  Issue,
} from '../../../../contexts/collaboration/contracts/repository-client.api'
import { RepositoryMarkdown } from './repository-markdown.view'
import { MarkdownField } from './repository-markdown-field.view'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import type { ComponentProps } from 'react'

/** Show actual previous versions; older unrecorded or expired revisions are explicitly unknown. */
function CommentHistory({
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
    comment: m.issue_comment_body,
    edit: m.edit_delete_issue_comment,
    body: m.edit_issue_comment_content,
    save: m.save_issue_comment,
    remove: m.confirm_delete_issue_comment,
    moderate: m.confirm_moderate_issue_comment,
    operations: {
      update: 'repository.issueComment.update',
      remove: 'repository.issueComment.delete',
      moderate: 'repository.issueComment.moderate',
      add: 'repository.issueCommentReaction.add',
      removeReaction: 'repository.issueCommentReaction.remove',
    },
  },
  discussion: {
    comment: m.discussion_comment_body,
    edit: m.edit_delete_discussion_comment,
    body: m.edit_discussion_comment,
    save: m.save_discussion_comment,
    remove: m.confirm_delete_discussion_comment,
    moderate: m.confirm_moderate_discussion_comment,
    operations: {
      update: 'repository.discussionComment.update',
      remove: 'repository.discussionComment.delete',
      moderate: 'repository.discussionComment.moderate',
      add: 'repository.discussionCommentReaction.add',
      removeReaction: 'repository.discussionCommentReaction.remove',
    },
  },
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

/** One presentation for the shared Repository Comment lifecycle.
 * Issue and Discussion still supply their distinct source capabilities and bind their own target.
 */
export function CommentContent({
  kind,
  comment,
  editable,
  moderatable,
  reactionsWritable,
  pending,
  renderMentionPicker,
  change,
}: {
  kind: keyof typeof copy
  comment: Omit<NonNullable<Issue['comments']>[number], 'authorId' | 'createdAt'>
  editable: boolean
  moderatable: boolean
  reactionsWritable: boolean
  pending: boolean
  renderMentionPicker?: ComponentProps<typeof MarkdownField>['renderMentionPicker']
  change: (command: CommentChange | CommentReactionChange) => void
}) {
  const { id, body, deleted, moderated, deletedBy, version, history, reactions, updatedAt } =
    comment
  if (deleted)
    return (
      <>
        <p className="text-muted-foreground">
          {moderated ? m.comment_removed_by_moderator() : m.comment_deleted()}
        </p>
        {deletedBy && (
          <span className="text-xs text-muted-foreground">
            {m.removed_by()}
            {deletedBy}
          </span>
        )}
      </>
    )
  const target = { commentId: id, expectedVersion: version ?? 1 }
  const key = id + ':' + target.expectedVersion
  const text = copy[kind]
  const reactionByKind = new Map(reactions?.map((item) => [item.kind, item]))
  const edited = updatedAt !== undefined && (
    <span className="text-xs text-muted-foreground">{m.edited()}</span>
  )
  return (
    <>
      <RepositoryMarkdown label={text.comment()} content={body} />
      {kind === 'issue' && edited}
      <CommentHistory version={version} history={history} />
      {moderatable && (
        <Collapsible key={'moderate:' + key}>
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
              onClick={() => change({ action: 'moderate-comment', ...target })}
            >
              {text.moderate()}
            </Button>
          </CollapsibleContent>
        </Collapsible>
      )}
      <div role="group" aria-label={m.comment_reactions()} className="flex flex-wrap gap-1">
        {commentReactionKinds
          .filter((reaction) => reactionsWritable || reactionByKind.has(reaction))
          .map((reaction) => {
            const item = reactionByKind.get(reaction)
            const label = labels[reaction]()
            const selected = item?.viewerHasReacted ?? false
            return (
              <Button
                key={reaction}
                type="button"
                variant="outline"
                size="sm"
                aria-label={label + ' ' + (item?.count ?? 0)}
                aria-pressed={selected}
                disabled={!reactionsWritable || pending}
                data-operation-id={selected ? text.operations.removeReaction : text.operations.add}
                onClick={() =>
                  change({
                    action: selected ? 'remove-reaction' : 'add-reaction',
                    commentId: id,
                    reaction,
                  })
                }
              >
                {label.split(' ')[0]} {item?.count ?? 0}
              </Button>
            )
          })}
      </div>
      {kind === 'discussion' && edited}
      {editable && (
        <Collapsible key={key} className="grid gap-2">
          <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
            {text.edit()}
          </CollapsibleTrigger>
          <CollapsibleContent className="grid gap-2">
            <form
              className="grid gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                change({
                  action: 'edit-comment',
                  ...target,
                  body: formText(new FormData(event.currentTarget).get('body')),
                })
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
              onClick={() => change({ action: 'delete-comment', ...target })}
            >
              {text.remove()}
            </Button>
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  )
}
