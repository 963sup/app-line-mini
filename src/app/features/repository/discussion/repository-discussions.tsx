import { refreshFamilies } from '../sync'
import { useRepository } from '../use-repository'
import { formText } from '@/shadcn/lib/form-text'
import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { Empty, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shadcn/components/ui/input-group'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import { ChevronDownIcon, Search } from 'lucide-react'
import { MarkdownField } from '../markdown-field'
import { RepositoryMarkdown } from '../repository-markdown'
import { CommentHistory } from '../comment-history'
import { CommentReactions } from '../comment-reactions'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { queryOptions, useQueryClient } from '@tanstack/react-query'
import { RepositoryLabels } from '../label/repository-labels'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as read } from '../../../../routes/functions/repository/discussion/read-discussions.functions'
import { run as write } from '../../../../routes/functions/repository/discussion/manage-discussions.functions'
import { run as announcementReceipt } from '../../../../routes/functions/account/read-receipt/discussion-announcement-read.functions'
import type { DiscussionCommand } from '../../../../contexts/repository/contracts/client.ts'

type DiscussionFilters = {
  category?: string
  q?: string
  state?: 'closed' | 'all'
  sort?: 'newest'
}

type Scope = { subject: string; repositoryId: string }
const discussionKey = ({ subject, repositoryId }: Scope) =>
  ['repository.discussions', subject, repositoryId] as const
function discussionOptions(scope: Scope, number?: number) {
  return queryOptions({
    queryKey: [...discussionKey(scope), number ?? null],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, number }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
function DiscussionFormPanel({
  label,
  children,
}: {
  label: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger render={<Button ref={trigger} variant="outline" size="sm" />}>
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent keepMounted className="mt-2">
        {children(() => {
          setOpen(false)
          trigger.current?.focus()
        })}
      </CollapsibleContent>
    </Collapsible>
  )
}

function AnnouncementReceipt({
  scope,
  discussionId,
  announcement,
}: {
  scope: Scope
  discussionId: string
  announcement: { version: number; ownerGeneration: number }
}) {
  const cache = useQueryClient()
  const data = { ...scope, discussionId, ...announcement }
  const queryKey = ['notification.discussionAnnouncementRead', data] as const
  const query = useRepository().useView('receipt', {
    queryKey,
    queryFn: async () => {
      const result = await announcementReceipt({ data: { ...data, action: 'read' } })
      if (result.status !== 'ok') throw result
      return result.read
    },
  })
  const mark = useRepository().useCommand('discussion.receipt', {
    mutationFn: async () => {
      const result = await announcementReceipt({ data: { ...data, action: 'mark' } })
      if (result.status !== 'ok') throw result
      return result.read
    },
    onSettled: () => refreshFamilies(cache, [queryKey]),
  })
  return (
    <div className="flex flex-wrap items-center gap-2">
      {query.isSuccess && <span>{query.data ? m.read_zh() : m.unread_zh()}</span>}
      {query.isSuccess && !query.data && (
        <Button
          size="sm"
          variant="outline"
          disabled={mark.isPending}
          data-operation-id="notification.discussionAnnouncementRead.mark"
          onClick={() => mark.mutate()}
        >
          {m.mark_read()}
        </Button>
      )}
      {(query.isError || mark.isError) && (
        <p role="alert">{failureText(query.error ?? mark.error)}</p>
      )}
    </div>
  )
}

/** 討論詳情依來源留言引用呈現單層討論串，異動沿用具名操作。 */
/** Presents individual discussion comments as shared neutral panels. */
export function RepositoryDiscussions({
  scope,
  number,
  renderThread,
  renderIssue,
  communityInsightsLink,
  renderMentionPicker,
  browse,
  announcementOnly = false,
}: {
  scope: Scope
  number?: number
  announcementOnly?: boolean
  browse?: DiscussionFilters & { update: (patch: DiscussionFilters) => void }
  renderIssue?: (number: number) => ReactNode
  communityInsightsLink?: ReactNode
  renderMentionPicker?: (insert: (id: string) => void) => ReactNode
  renderThread?: (number: number, title: string) => ReactNode
}) {
  const options = discussionOptions(scope, number)
  const query = useRepository().useView('discussions', options)
  const cache = useQueryClient()
  const searchId = useId()
  const formId = useId()
  const last = useRef<{ payload: string; id: string } | null>(null)
  const save = useRepository().useCommand('discussion.write', {
    mutationFn: async (command: DiscussionCommand) => {
      const result = await write({ data: { ...scope, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSettled: async (_, _error, command) => {
      const { subject, repositoryId } = scope
      const affected = cache
        .getQueryCache()
        .findAll({
          predicate: ({ queryKey: k }) =>
            k[1] === subject &&
            k[3] === repositoryId &&
            ((k[0] === 'repository.source-insights' && k[4] === 'community') ||
              (command.action === 'create-issue' &&
                ['repository.issues', 'repository.pulse', 'repository.contributors'].includes(
                  String(k[0]),
                ))),
        })
        .map((q) => q.queryKey)
      await refreshFamilies(cache, [[...discussionKey(scope), null], options.queryKey, ...affected])
    },
  })
  function submit(
    event: FormEvent<HTMLFormElement>,
    intent: (form: FormData, id: string) => DiscussionCommand,
    close?: () => void,
  ) {
    event.preventDefault()
    const form = event.currentTarget,
      data = new FormData(form),
      payload = JSON.stringify([scope, number, [...data]])
    if (last.current?.payload !== payload) last.current = { payload, id: crypto.randomUUID() }
    save.mutate(intent(data, last.current.id), {
      onSuccess: () => {
        form.reset()
        close?.()
        last.current = null
      },
    })
  }
  if (query.isPending) return <p role="status">{m.loading_discussions()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  if (!query.data) return <p>{m.discussion_unavailable()}</p>
  const {
    canManage = false,
    canPublishAnnouncement = false,
    archived = true,
  } = query.data.capabilities ?? {}
  const detail = query.data.detail
  type Comment = NonNullable<typeof detail>['comments'][number]
  const comments = detail?.comments ?? []
  const topLevelIds = new Set(comments.filter((c) => !c.parentId).map((c) => c.id))
  const replies = new Map<string, Array<Comment>>()
  const roots: Array<Comment> = []
  // 只將有效的頂層引用分組；未知父項的舊留言仍可見，但不可再回覆。
  for (const comment of comments) {
    if (comment.parentId && topLevelIds.has(comment.parentId)) {
      const thread = replies.get(comment.parentId) ?? []
      thread.push(comment)
      replies.set(comment.parentId, thread)
    } else {
      roots.push(comment)
    }
  }

  /** 呈現單筆留言及答案操作，頂層與回覆都沿用相同來源權限。 */
  function commentContent(c: Comment) {
    if (!detail) return null
    return (
      <>
        <p className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span>
            {m.author_label()}
            {c.authorId || m.unknown()}
          </span>
          {c.createdAt === undefined ? (
            <span>{m.unknown_time()}</span>
          ) : (
            <time dateTime={new Date(c.createdAt).toISOString()}>
              {formatDateTime(c.createdAt)}
            </time>
          )}
        </p>
        {c.deleted ? (
          <p className="text-muted-foreground">
            {c.moderated ? m.comment_removed_by_moderator() : m.comment_deleted()}
          </p>
        ) : (
          <RepositoryMarkdown label={m.discussion_comment_body()} content={c.body} />
        )}
        {!c.deleted && <CommentHistory version={c.version} history={c.history} />}
        {c.deleted && c.deletedBy && (
          <span className="text-xs text-muted-foreground">
            {m.removed_by()}
            {c.deletedBy}
          </span>
        )}
        {!archived &&
          !detail.closed &&
          canManage &&
          !c.deleted &&
          detail.answerId !== c.id &&
          c.authorId !== scope.subject && (
            <Collapsible key={'moderate:' + c.id + ':' + (c.version ?? 1)}>
              <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
                {m.manage_comments()}
              </CollapsibleTrigger>
              <CollapsibleContent>
                <Button
                  size="sm"
                  type="button"
                  variant="destructive"
                  disabled={save.isPending}
                  data-operation-id="repository.discussionComment.moderate"
                  onClick={() =>
                    save.mutate({
                      action: 'moderate-comment',
                      discussionId: detail.id,
                      commentId: c.id,
                      expectedVersion: c.version ?? 1,
                    })
                  }
                >
                  {m.confirm_moderate_discussion_comment()}
                </Button>
              </CollapsibleContent>
            </Collapsible>
          )}
        {!c.deleted && (
          <CommentReactions
            reactions={c.reactions}
            writable={!archived && !detail.closed}
            pending={save.isPending}
            operationIds={{
              add: 'repository.discussionCommentReaction.add',
              remove: 'repository.discussionCommentReaction.remove',
            }}
            onChange={(reaction, remove) =>
              save.mutate({
                action: remove ? 'remove-reaction' : 'add-reaction',
                discussionId: detail.id,
                commentId: c.id,
                reaction,
              })
            }
          />
        )}
        {!c.deleted && c.updatedAt !== undefined && (
          <span className="text-xs text-muted-foreground">{m.edited()}</span>
        )}
        {!archived &&
          !detail.closed &&
          !c.deleted &&
          detail.answerId !== c.id &&
          c.authorId === scope.subject && (
            <Collapsible key={c.id + ':' + (c.version ?? 1)} className="grid gap-2">
              <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
                {m.edit_delete_discussion_comment()}
              </CollapsibleTrigger>
              <CollapsibleContent className="grid gap-2">
                <form
                  className="grid gap-2"
                  onSubmit={(event) => {
                    event.preventDefault()
                    save.mutate({
                      action: 'edit-comment',
                      discussionId: detail.id,
                      commentId: c.id,
                      expectedVersion: c.version ?? 1,
                      body: formText(new FormData(event.currentTarget).get('body')),
                    })
                  }}
                >
                  <MarkdownField
                    label={m.edit_discussion_comment()}
                    name="body"
                    defaultValue={c.body}
                    disabled={save.isPending}
                    renderMentionPicker={renderMentionPicker}
                  />
                  <Button
                    size="sm"
                    variant="default"
                    type="submit"
                    disabled={save.isPending}
                    data-operation-id="repository.discussionComment.update"
                  >
                    {m.save_discussion_comment()}
                  </Button>
                </form>
                <Button
                  size="sm"
                  type="button"
                  variant="destructive"
                  disabled={save.isPending}
                  data-operation-id="repository.discussionComment.delete"
                  onClick={() =>
                    save.mutate({
                      action: 'delete-comment',
                      discussionId: detail.id,
                      commentId: c.id,
                      expectedVersion: c.version ?? 1,
                    })
                  }
                >
                  {m.confirm_delete_discussion_comment()}
                </Button>
              </CollapsibleContent>
            </Collapsible>
          )}
        {detail.answerId === c.id && <strong>{m.accepted_answer()}</strong>}
        {detail.question && canManage && !archived && !c.deleted && (
          <Button
            size="sm"
            variant="outline"
            disabled={save.isPending}
            onClick={() =>
              save.mutate(
                detail.answerId === c.id
                  ? {
                      action: 'clear-answer',
                      discussionId: detail.id,
                      version: detail.version,
                    }
                  : {
                      action: 'answer',
                      discussionId: detail.id,
                      version: detail.version,
                      commentId: c.id,
                    },
              )
            }
          >
            {detail.answerId === c.id ? m.unaccept_answer() : m.accept_answer()}
          </Button>
        )}
      </>
    )
  }
  if (announcementOnly && number !== undefined && !detail?.announcement)
    return <p role="status">{m.no_accessible_announcements()}</p>
  const categories = (query.data.categories ?? []).filter(
    (category) => !announcementOnly || category.format === 'announcement',
  )
  const discussions = query.data.discussions ?? []
  const selectedCategory = categories.find((category) => category.id === browse?.category)
  const term = browse?.q?.trim().toLowerCase() ?? ''
  const shown = discussions.filter(
    (discussion) =>
      (!announcementOnly || categories.some((category) => category.id === discussion.categoryId)) &&
      (!browse?.category || discussion.categoryId === browse.category) &&
      ((announcementOnly && !browse) ||
        browse?.state === 'all' ||
        discussion.closed === (browse?.state === 'closed')) &&
      (discussion.title.toLowerCase().includes(term) || (term && '#' + discussion.number === term)),
  )
  if (browse?.sort === 'newest') shown.sort((a, b) => b.number - a.number)
  return (
    <div
      role="region"
      aria-label={announcementOnly ? m.discussion_announcements_tool() : m.repository_discussions()}
      className="grid min-w-0 gap-4"
    >
      {detail ? (
        <>
          <h2>
            #{detail.number} {detail.title}
          </h2>
          <RepositoryMarkdown label={m.discussion_body()} content={detail.body} />
          {detail.announcement && (
            <>
              <AnnouncementReceipt
                scope={scope}
                discussionId={detail.id}
                announcement={detail.announcement}
              />
              {canPublishAnnouncement && !archived && (
                <DiscussionFormPanel
                  key={detail.id + ':' + detail.announcement.version}
                  label={m.revise()}
                >
                  {(close) => (
                    <form
                      className="grid gap-2"
                      onSubmit={(event) =>
                        submit(
                          event,
                          (form) => ({
                            action: 'revise-announcement',
                            discussionId: detail.id,
                            version: detail.announcement!.version,
                            title: formText(form.get('title')),
                            body: formText(form.get('body')),
                          }),
                          close,
                        )
                      }
                    >
                      <Field>
                        <FieldLabel htmlFor={formId + '-announcement-title'}>
                          {m.discussion_title()}
                        </FieldLabel>
                        <Input
                          id={formId + '-announcement-title'}
                          name="title"
                          defaultValue={detail.title}
                          required
                          maxLength={256}
                        />
                      </Field>
                      <MarkdownField
                        label={m.discussion_body()}
                        name="body"
                        defaultValue={detail.body}
                        disabled={save.isPending}
                        renderMentionPicker={renderMentionPicker}
                      />
                      <Button
                        size="sm"
                        type="submit"
                        disabled={save.isPending}
                        data-operation-id="repository.discussionAnnouncement.revise"
                      >
                        {m.revise()}
                      </Button>
                    </form>
                  )}
                </DiscussionFormPanel>
              )}
              {canPublishAnnouncement && !archived && (
                <DiscussionFormPanel label={m.withdraw_announcement()}>
                  {() => (
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={save.isPending}
                      data-operation-id="repository.discussionAnnouncement.withdraw"
                      onClick={() =>
                        save.mutate({
                          action: 'withdraw-announcement',
                          discussionId: detail.id,
                          version: detail.announcement!.version,
                        })
                      }
                    >
                      {m.withdraw_announcement()}
                    </Button>
                  )}
                </DiscussionFormPanel>
              )}
            </>
          )}
          {detail.issueNumbers.map((itemNumber) => (
            <p key={itemNumber}>{renderIssue?.(itemNumber)}</p>
          ))}
          {canManage && !archived && (
            <form
              onSubmit={(event) =>
                submit(event, (_, id) => ({ action: 'create-issue', discussionId: detail.id, id }))
              }
            >
              <Button size="sm" variant="default" type="submit" disabled={save.isPending}>
                {m.create_issue_from_discussion()}
              </Button>
            </form>
          )}
          <RepositoryLabels
            scope={scope}
            target={{ kind: 'discussion', id: detail.id }}
            canWrite={canManage && !archived}
          />
          <p>{detail.closed ? m.closed() : m.opening()}</p>
          {canManage && !archived && (
            <Button
              size="sm"
              variant="outline"
              disabled={save.isPending}
              onClick={() =>
                save.mutate({
                  action: detail.closed ? 'reopen' : 'close',
                  discussionId: detail.id,
                  version: detail.version,
                })
              }
            >
              {detail.closed ? m.reopen_discussion() : m.close_discussion()}
            </Button>
          )}
          {detail.answerId && comments.some((c) => c.id === detail.answerId) && (
            <p className="ui-panel">
              <a href={'#' + detail.answerId} className="underline">
                {m.go_accepted_answer()}
              </a>
            </p>
          )}
          <ul aria-label={m.discussion_comment()} className="grid gap-3">
            {roots.map((c) => (
              <li key={c.id} id={c.id} className="grid gap-2 ui-panel">
                {c.parentId && (
                  <p className="text-xs text-muted-foreground">
                    {m.original_comment_unavailable()}
                  </p>
                )}
                {commentContent(c)}
                {!!replies.get(c.id)?.length && (
                  <ul aria-label={m.comment_reply()} className="grid gap-2 border-s ps-3">
                    {replies.get(c.id)?.map((reply) => (
                      <li key={reply.id} id={reply.id} className="grid gap-1 border-t py-2">
                        {commentContent(reply)}
                      </li>
                    ))}
                  </ul>
                )}
                {!archived && !detail.closed && !c.parentId && !c.deleted && (
                  <DiscussionFormPanel label={m.reply_comment()}>
                    {(close) => (
                      <form
                        onSubmit={(e) =>
                          submit(
                            e,
                            (f, id) => ({
                              action: 'comment',
                              discussionId: detail.id,
                              id,
                              parentId: formText(f.get('parentId')),
                              body: formText(f.get('reply')),
                            }),
                            close,
                          )
                        }
                      >
                        <FieldGroup className="gap-2">
                          <input type="hidden" name="parentId" value={c.id} />
                          <Field>
                            <MarkdownField
                              id={formId + '-reply-' + c.id}
                              label={m.reply_content()}
                              name="reply"
                              disabled={save.isPending}
                              renderMentionPicker={renderMentionPicker}
                            />
                          </Field>
                          <Button
                            size="sm"
                            variant="default"
                            type="submit"
                            disabled={save.isPending}
                          >
                            {m.submit_reply()}
                          </Button>
                        </FieldGroup>
                      </form>
                    )}
                  </DiscussionFormPanel>
                )}
              </li>
            ))}
          </ul>
          {!archived && !detail.closed && (
            <form
              onSubmit={(e) =>
                submit(e, (f, id) => ({
                  action: 'comment',
                  discussionId: detail.id,
                  id,
                  body: formText(f.get('comment')),
                }))
              }
            >
              <Field>
                <MarkdownField
                  id={formId + '-comment'}
                  label={m.comment_content()}
                  name="comment"
                  disabled={save.isPending}
                  renderMentionPicker={renderMentionPicker}
                />
              </Field>
              <Button size="sm" variant="default" type="submit" disabled={save.isPending}>
                {m.add_comment()}
              </Button>
            </form>
          )}
        </>
      ) : (
        <>
          <div className="page-split">
            <nav aria-label={m.discussion_category()} className="page-subnav">
              <button
                type="button"
                aria-current={!browse?.category ? 'true' : undefined}
                onClick={() => browse?.update({ category: undefined })}
              >
                {m.all_discussion_zh()}
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  aria-current={browse?.category === category.id ? 'true' : undefined}
                  onClick={() => browse?.update({ category: category.id })}
                >
                  {category.name}
                </button>
              ))}
            </nav>
            {communityInsightsLink && (
              <Collapsible>
                <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group" />}>
                  Resources
                  <ChevronDownIcon
                    aria-hidden="true"
                    data-icon="inline-end"
                    className="group-aria-expanded:rotate-180"
                  />
                </CollapsibleTrigger>
                <CollapsibleContent className="p-2">{communityInsightsLink}</CollapsibleContent>
              </Collapsible>
            )}
            <div className="grid gap-4">
              <h2 className="text-lg font-semibold">{selectedCategory?.name ?? m.discussions()}</h2>
              {browse && (
                <div className="resource-list-toolbar flex flex-wrap items-end gap-3">
                  <form
                    key={browse.q}
                    className="flex items-end gap-2"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const q = formText(new FormData(event.currentTarget).get('q')).trim()
                      browse.update({ q: q || undefined })
                    }}
                  >
                    <Field className="gap-1">
                      <FieldLabel htmlFor={searchId}>{m.search_discussions()}</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id={searchId}
                          name="q"
                          defaultValue={browse.q}
                          maxLength={256}
                          placeholder={m.title_or_number()}
                        />
                        <InputGroupAddon>
                          <Search aria-hidden="true" />
                        </InputGroupAddon>
                      </InputGroup>
                    </Field>
                    <Button size="sm" type="submit" variant="outline">
                      {m.search_button()}
                    </Button>
                  </form>
                  <label className="grid gap-1">
                    {m.status()}
                    <NativeSelect
                      value={browse.state ?? 'open'}
                      onChange={(event) => {
                        const state = event.currentTarget.value
                        browse.update({
                          state: state === 'closed' || state === 'all' ? state : undefined,
                        })
                      }}
                    >
                      <NativeSelectOption value="open">{m.open()}</NativeSelectOption>
                      <NativeSelectOption value="closed">{m.closed()}</NativeSelectOption>
                      <NativeSelectOption value="all">{m.all_states()}</NativeSelectOption>
                    </NativeSelect>
                  </label>
                  <label className="grid gap-1">
                    {m.sort()}
                    <NativeSelect
                      value={browse.sort ?? 'activity'}
                      onChange={(event) =>
                        browse.update({
                          sort: event.currentTarget.value === 'newest' ? 'newest' : undefined,
                        })
                      }
                    >
                      <NativeSelectOption value="activity">
                        {m.recent_activity()}
                      </NativeSelectOption>
                      <NativeSelectOption value="newest">{m.latest_created()}</NativeSelectOption>
                    </NativeSelect>
                  </label>
                </div>
              )}
              {canManage && !archived && (
                <DiscussionFormPanel label="New category">
                  {(close) => (
                    <form
                      onSubmit={(e) =>
                        submit(
                          e,
                          (f, id) => ({
                            action: 'create-category',
                            id,
                            name: formText(f.get('name')),
                            format:
                              announcementOnly || f.get('format') === 'announcement'
                                ? 'announcement'
                                : f.get('format') === 'question'
                                  ? 'question'
                                  : 'open',
                          }),
                          close,
                        )
                      }
                    >
                      <FieldGroup className="gap-2">
                        <Field>
                          <FieldLabel htmlFor={formId + '-name'}>{m.category_name()}</FieldLabel>
                          <Input id={formId + '-name'} name="name" required maxLength={128} />
                        </Field>
                        {announcementOnly ? (
                          <input type="hidden" name="format" value="announcement" />
                        ) : (
                          <Field>
                            <FieldLabel htmlFor={formId + '-format'}>
                              {m.discussion_format()}
                            </FieldLabel>
                            <NativeSelect id={formId + '-format'} name="format">
                              <NativeSelectOption value="open">
                                {m.open_discussions()}
                              </NativeSelectOption>
                              <NativeSelectOption value="question">
                                {m.questions_answers()}
                              </NativeSelectOption>
                              <NativeSelectOption value="announcement">
                                {m.announcements()}
                              </NativeSelectOption>
                            </NativeSelect>
                          </Field>
                        )}
                        <Button size="sm" variant="default" disabled={save.isPending} type="submit">
                          {m.create_category()}
                        </Button>
                      </FieldGroup>
                    </form>
                  )}
                </DiscussionFormPanel>
              )}
              {categories.some((c) => canPublishAnnouncement || c.format !== 'announcement') ? (
                !archived && (
                  <DiscussionFormPanel label="New discussion">
                    {(close) => (
                      <form
                        className="grid max-w-lg gap-2"
                        onSubmit={(e) =>
                          submit(
                            e,
                            (f, id) => ({
                              action: 'start',
                              id,
                              categoryId: formText(f.get('category')),
                              title: formText(f.get('title')),
                              body: formText(f.get('body')),
                            }),
                            close,
                          )
                        }
                      >
                        <FieldGroup className="gap-2">
                          <Field>
                            <FieldLabel htmlFor={formId + '-category'}>
                              {m.discussion_category()}
                            </FieldLabel>
                            <NativeSelect
                              id={formId + '-category'}
                              key={selectedCategory?.id}
                              required
                              name="category"
                              defaultValue={
                                selectedCategory?.format === 'announcement' &&
                                !canPublishAnnouncement
                                  ? undefined
                                  : selectedCategory?.id
                              }
                            >
                              {categories
                                .filter(
                                  (c) => canPublishAnnouncement || c.format !== 'announcement',
                                )
                                .map((c) => (
                                  <NativeSelectOption key={c.id} value={c.id}>
                                    {c.name}
                                  </NativeSelectOption>
                                ))}
                            </NativeSelect>
                          </Field>
                          <Field>
                            <FieldLabel htmlFor={formId + '-title'}>
                              {m.discussion_title()}
                            </FieldLabel>
                            <Input id={formId + '-title'} name="title" required maxLength={256} />
                          </Field>
                          <Field>
                            <MarkdownField
                              id={formId + '-body'}
                              label={m.discussion_content()}
                              name="body"
                              disabled={save.isPending}
                              renderMentionPicker={renderMentionPicker}
                            />
                          </Field>
                          <Button
                            size="sm"
                            variant="default"
                            type="submit"
                            disabled={save.isPending}
                          >
                            {m.start_discussion()}
                          </Button>
                        </FieldGroup>
                      </form>
                    )}
                  </DiscussionFormPanel>
                )
              ) : (
                <p>
                  {canManage && !archived
                    ? m.create_category_first()
                    : m.no_discussion_categories()}
                </p>
              )}
              {shown.length ? (
                <ul className="resource-list">
                  {shown.map((discussion) => (
                    <li key={discussion.id} className="resource-list-row grid gap-1">
                      <div className="font-semibold break-words">
                        {renderThread?.(discussion.number, discussion.title)}
                      </div>
                      <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
                        <span>
                          {
                            categories.find((category) => category.id === discussion.categoryId)
                              ?.name
                          }
                        </span>
                        {categories.find((c) => c.id === discussion.categoryId)?.format ===
                          'announcement' && <span>{m.announcements()}</span>}
                        <span>{discussion.closed ? m.closed() : m.open()}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty role="status" className="border">
                  <EmptyHeader>
                    <EmptyTitle>
                      {discussions.length ? m.no_matching_discussions() : m.no_discussions()}
                    </EmptyTitle>
                  </EmptyHeader>
                </Empty>
              )}
            </div>
          </div>
        </>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </div>
  )
}
