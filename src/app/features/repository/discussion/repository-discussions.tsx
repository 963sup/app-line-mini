import { Empty, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { Field, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shadcn/components/ui/input-group'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/shadcn/components/ui/collapsible'
import { ChevronDownIcon, Search } from 'lucide-react'
import { MarkdownField } from '../markdown-field'
import { RepositoryMarkdown } from '../repository-markdown'
import { CommentHistory } from '../comment-history'
import { CommentReactions } from '../comment-reactions'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'
import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { repositoryKeys } from '../query-keys'
import { RepositoryLabels } from '../label/repository-labels'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import { run as read } from '../../../../routes/functions/repository/discussion/read-discussions.functions'
import { run as write } from '../../../../routes/functions/repository/discussion/manage-discussions.functions'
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

/** 討論詳情依來源留言引用呈現單層討論串，異動沿用具名操作。 */
/** Presents individual discussion comments as shared neutral panels. */
export function RepositoryDiscussions({
  scope,
  number,
  canManage,
  archived,
  renderThread,
  renderIssue,
  communityInsightsLink,
  renderMentionPicker,
  browse,
}: {
  scope: Scope
  number?: number
  canManage: boolean
  archived: boolean
  browse?: DiscussionFilters & { update: (patch: DiscussionFilters) => void }
  renderIssue?: (number: number) => ReactNode
  communityInsightsLink?: ReactNode
  renderMentionPicker?: (insert: (id: string) => void) => ReactNode
  renderThread?: (number: number, title: string) => ReactNode
}) {
  const query = useQuery(discussionOptions(scope, number)),
    cache = useQueryClient()
  const searchId = useId()
  const formId = useId()
  const last = useRef<{ payload: string; id: string } | null>(null)
  const save = useMutation({
    mutationFn: async (command: DiscussionCommand) => {
      const result = await write({ data: { ...scope, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSettled: async (_, _error, command) => {
      await Promise.all([
        cache.invalidateQueries({ queryKey: discussionKey(scope) }),
        command.action === 'create-issue' &&
          cache.invalidateQueries({ queryKey: repositoryKeys.issueActor(scope.subject) }),
      ])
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
  if (query.isPending) return <p role="status">載入討論…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  if (!query.data) return <p>找不到可讀的討論。</p>
  const detail = query.data.detail
  type Comment = NonNullable<typeof detail>['comments'][number]
  const comments = detail?.comments ?? []
  const topLevelIds = new Set(comments.filter((c) => !c.parentId).map((c) => c.id))
  const replies = new Map<string, Comment[]>()
  const roots: Comment[] = []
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
          <span>作者：{c.authorId || '未知'}</span>
          {c.createdAt === undefined ? (
            <span>時間未知</span>
          ) : (
            <time dateTime={new Date(c.createdAt).toISOString()}>
              {new Date(c.createdAt).toLocaleString('zh-TW')}
            </time>
          )}
        </p>
        {c.deleted ? (
          <p className="text-muted-foreground">
            {c.moderated ? '留言已由管理者移除' : '留言已刪除'}
          </p>
        ) : (
          <RepositoryMarkdown label="討論留言本文" content={c.body} />
        )}
        {!c.deleted && <CommentHistory version={c.version} history={c.history} />}
        {c.deleted && c.deletedBy && (
          <span className="text-xs text-muted-foreground">移除者：{c.deletedBy}</span>
        )}
        {!archived &&
          !detail.closed &&
          canManage &&
          !c.deleted &&
          detail.answerId !== c.id &&
          c.authorId !== scope.subject && (
            <Collapsible key={'moderate:' + c.id + ':' + (c.version ?? 1)}>
              <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
                管理留言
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
                  確認管理者移除討論留言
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
          <span className="text-xs text-muted-foreground">已編輯</span>
        )}
        {!archived &&
          !detail.closed &&
          !c.deleted &&
          detail.answerId !== c.id &&
          c.authorId === scope.subject && (
            <Collapsible key={c.id + ':' + (c.version ?? 1)} className="grid gap-2">
              <CollapsibleTrigger render={<Button type="button" variant="outline" size="sm" />}>
                編輯／刪除討論留言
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
                      body: String(new FormData(event.currentTarget).get('body')),
                    })
                  }}
                >
                  <MarkdownField
                    label="編輯討論留言內容"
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
                    儲存討論留言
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
                  確認刪除討論留言
                </Button>
              </CollapsibleContent>
            </Collapsible>
          )}
        {detail.answerId === c.id && <strong>已採納的答案</strong>}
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
            {detail.answerId === c.id ? '取消採納' : '採納答案'}
          </Button>
        )}
      </>
    )
  }
  const categories = query.data.categories ?? []
  const discussions = query.data.discussions ?? []
  const selectedCategory = categories.find((category) => category.id === browse?.category)
  const term = browse?.q?.trim().toLowerCase() ?? ''
  const shown = discussions.filter(
    (discussion) =>
      (!browse?.category || discussion.categoryId === browse.category) &&
      (browse?.state === 'all' || discussion.closed === (browse?.state === 'closed')) &&
      (discussion.title.toLowerCase().includes(term) || (term && '#' + discussion.number === term)),
  )
  if (browse?.sort === 'newest') shown.sort((a, b) => b.number - a.number)
  return (
    <div role="region" aria-label="儲存庫討論" className="grid min-w-0 gap-4">
      {detail ? (
        <>
          <h2>
            #{detail.number} {detail.title}
          </h2>
          <RepositoryMarkdown label="討論本文" content={detail.body} />
          {detail.issueNumbers.map((number) => (
            <p key={number}>{renderIssue?.(number)}</p>
          ))}
          {canManage && !archived && (
            <form
              onSubmit={(event) =>
                submit(event, (_, id) => ({ action: 'create-issue', discussionId: detail.id, id }))
              }
            >
              <Button size="sm" variant="default" type="submit" disabled={save.isPending}>
                從討論建立 Issue
              </Button>
            </form>
          )}
          <RepositoryLabels
            scope={scope}
            target={{ kind: 'discussion', id: detail.id }}
            canWrite={canManage && !archived}
          />
          <p>{detail.closed ? '已關閉' : '開啟中'}</p>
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
              {detail.closed ? '重開討論' : '關閉討論'}
            </Button>
          )}
          {detail.answerId && comments.some((c) => c.id === detail.answerId) && (
            <p className="ui-panel">
              <a href={'#' + detail.answerId} className="underline">
                前往採納答案
              </a>
            </p>
          )}
          <ul aria-label="討論留言" className="grid gap-3">
            {roots.map((c) => (
              <li key={c.id} id={c.id} className="grid gap-2 ui-panel">
                {c.parentId && <p className="text-xs text-muted-foreground">原留言無法定位</p>}
                {commentContent(c)}
                {!!replies.get(c.id)?.length && (
                  <ul aria-label="留言回覆" className="grid gap-2 border-s ps-3">
                    {replies.get(c.id)?.map((reply) => (
                      <li key={reply.id} id={reply.id} className="grid gap-1 border-t py-2">
                        {commentContent(reply)}
                      </li>
                    ))}
                  </ul>
                )}
                {!archived && !detail.closed && !c.parentId && !c.deleted && (
                  <DiscussionFormPanel label="回覆留言">
                    {(close) => (
                      <form
                        onSubmit={(e) =>
                          submit(
                            e,
                            (f, id) => ({
                              action: 'comment',
                              discussionId: detail.id,
                              id,
                              parentId: String(f.get('parentId')),
                              body: String(f.get('reply')),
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
                              label="回覆內容"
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
                            送出回覆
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
                  body: String(f.get('comment')),
                }))
              }
            >
              <Field>
                <MarkdownField
                  id={formId + '-comment'}
                  label="留言內容"
                  name="comment"
                  disabled={save.isPending}
                  renderMentionPicker={renderMentionPicker}
                />
              </Field>
              <Button size="sm" variant="default" type="submit" disabled={save.isPending}>
                新增留言
              </Button>
            </form>
          )}
        </>
      ) : (
        <>
          <div className="page-split">
            <nav aria-label="討論分類" className="page-subnav">
              <button
                type="button"
                aria-current={!browse?.category ? 'true' : undefined}
                onClick={() => browse?.update({ category: undefined })}
              >
                所有討論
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
              <h2 className="text-lg font-semibold">{selectedCategory?.name ?? 'Discussions'}</h2>
              {browse && (
                <div className="resource-list-toolbar flex flex-wrap items-end gap-3">
                  <form
                    key={browse.q}
                    className="flex items-end gap-2"
                    onSubmit={(event) => {
                      event.preventDefault()
                      const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
                      browse.update({ q: q || undefined })
                    }}
                  >
                    <Field className="gap-1">
                      <FieldLabel htmlFor={searchId}>搜尋討論</FieldLabel>
                      <InputGroup>
                        <InputGroupInput
                          id={searchId}
                          name="q"
                          defaultValue={browse.q}
                          maxLength={256}
                          placeholder="標題或 #編號"
                        />
                        <InputGroupAddon>
                          <Search aria-hidden="true" />
                        </InputGroupAddon>
                      </InputGroup>
                    </Field>
                    <Button size="sm" type="submit" variant="outline">
                      搜尋
                    </Button>
                  </form>
                  <label className="grid gap-1">
                    狀態
                    <NativeSelect
                      value={browse.state ?? 'open'}
                      onChange={(event) => {
                        const state = event.currentTarget.value
                        browse.update({
                          state: state === 'closed' || state === 'all' ? state : undefined,
                        })
                      }}
                    >
                      <NativeSelectOption value="open">開啟</NativeSelectOption>
                      <NativeSelectOption value="closed">已關閉</NativeSelectOption>
                      <NativeSelectOption value="all">全部狀態</NativeSelectOption>
                    </NativeSelect>
                  </label>
                  <label className="grid gap-1">
                    排序
                    <NativeSelect
                      value={browse.sort ?? 'activity'}
                      onChange={(event) =>
                        browse.update({
                          sort: event.currentTarget.value === 'newest' ? 'newest' : undefined,
                        })
                      }
                    >
                      <NativeSelectOption value="activity">最近活動</NativeSelectOption>
                      <NativeSelectOption value="newest">最新建立</NativeSelectOption>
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
                            name: String(f.get('name')),
                            format: f.get('format') === 'question' ? 'question' : 'open',
                          }),
                          close,
                        )
                      }
                    >
                      <FieldGroup className="gap-2">
                        <Field>
                          <FieldLabel htmlFor={formId + '-name'}>分類名稱</FieldLabel>
                          <Input id={formId + '-name'} name="name" required maxLength={128} />
                        </Field>
                        <Field>
                          <FieldLabel htmlFor={formId + '-format'}>討論形式</FieldLabel>
                          <NativeSelect id={formId + '-format'} name="format">
                            <NativeSelectOption value="open">開放討論</NativeSelectOption>
                            <NativeSelectOption value="question">問答</NativeSelectOption>
                          </NativeSelect>
                        </Field>
                        <Button size="sm" variant="default" disabled={save.isPending} type="submit">
                          建立分類
                        </Button>
                      </FieldGroup>
                    </form>
                  )}
                </DiscussionFormPanel>
              )}
              {categories.length ? (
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
                              categoryId: String(f.get('category')),
                              title: String(f.get('title')),
                              body: String(f.get('body')),
                            }),
                            close,
                          )
                        }
                      >
                        <FieldGroup className="gap-2">
                          <Field>
                            <FieldLabel htmlFor={formId + '-category'}>討論分類</FieldLabel>
                            <NativeSelect
                              id={formId + '-category'}
                              key={selectedCategory?.id}
                              required
                              name="category"
                              defaultValue={selectedCategory?.id}
                            >
                              {categories.map((c) => (
                                <NativeSelectOption key={c.id} value={c.id}>
                                  {c.name}
                                </NativeSelectOption>
                              ))}
                            </NativeSelect>
                          </Field>
                          <Field>
                            <FieldLabel htmlFor={formId + '-title'}>討論標題</FieldLabel>
                            <Input id={formId + '-title'} name="title" required maxLength={256} />
                          </Field>
                          <Field>
                            <MarkdownField
                              id={formId + '-body'}
                              label="討論內容"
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
                            發起討論
                          </Button>
                        </FieldGroup>
                      </form>
                    )}
                  </DiscussionFormPanel>
                )
              ) : (
                <p>{canManage && !archived ? '請先建立分類，即可發起討論。' : '尚無討論分類。'}</p>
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
                        <span>{discussion.closed ? '已關閉' : '開啟'}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty role="status" className="border">
                  <EmptyHeader>
                    <EmptyTitle>
                      {discussions.length ? '沒有符合條件的討論。' : '尚無討論。'}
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
