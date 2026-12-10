import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/shadcn/components/ui/field'
import { ButtonGroup } from '@/shadcn/components/ui/button-group'
import { Empty, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shadcn/components/ui/input-group'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { CircleCheck, CircleDot, CircleSlash, Search } from 'lucide-react'
import { useForm, useStore } from '@tanstack/react-form'
import { getCoreRowModel, useReactTable, type ColumnDef } from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import './repository-issues.css'
import { failureText } from '@/app/feedback/failure-text'
import { useMemo, useCallback, useId, useRef, useState, type ReactNode } from 'react'
import { issueListOptions, writeIssue, type IssueCommand } from './issue-queries'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { repositoryKeys } from '../query-keys'
import { RepositoryMilestones } from '../milestone/repository-milestones'
import { RepositoryLabels } from '../label/repository-labels'
import { IssueRelations } from './issue-relations'
import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'
import {
  selectIssueView,
  type IssueView,
} from '../../../../contexts/repository/contracts/client.ts'
import type {
  Issue,
  IssueRelation,
  IssueEvidence,
} from '../../../../contexts/repository/contracts/client'
import { IssueEvidenceReferences } from './issue-evidence'

function appendMention(text: string, id: string) {
  const token = '@{' + id + '}'
  const next = text ? text + ' ' + token : token
  return next.length <= 8192 ? next : text
}

const issueColumns: ColumnDef<Issue>[] = [{ accessorKey: 'title' }]
const activityDate = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })
const labels = { completed: '完成', not_planned: '不處理', duplicate: '重複' }

type IssueProps = {
  canWrite: boolean
  repositoryId: string
  subject: string
  ownerId: string
  renderIssueActions?: (issueId: string) => ReactNode
  onIssueChanged?: () => Promise<void>
  issueNumber?: number
  list?: {
    view: IssueView
    heading: string
    closed: boolean
    term: string
    onTerm: (term: string) => void
    onState: (closed: boolean) => void
  }
  renderMentionPicker?: (insert: (id: string) => void) => ReactNode
  archived?: boolean
  renderRelation?: (ref: IssueRelation) => ReactNode
  renderEvidence?: (ref: IssueEvidence) => ReactNode
  renderIssueLink?: (number: number) => ReactNode
}

export function RepositoryIssues({
  canWrite,
  repositoryId,
  subject,
  ownerId,
  renderIssueActions,
  onIssueChanged,
  issueNumber,
  list,
  renderMentionPicker,
  archived,
  renderIssueLink,
  renderEvidence,
  renderRelation,
}: IssueProps) {
  const options = issueListOptions(subject, ownerId, repositoryId, issueNumber)
  const query = useQuery(options)
  const change = useIssueChange(subject, ownerId, repositoryId, onIssueChanged)
  if (query.isPending) return <p role="status">載入 Issues…</p>
  if (issueNumber !== undefined && query.error instanceof Response && query.error.status === 404)
    return <p role="status">找不到可存取的 Issue。</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button type="button" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const canManage = query.data.canManage && !archived
  const actions = (issue: Issue) => (
    <div className="issue-actions">
      {renderIssueActions?.(issue.id)}
      {canManage && (
        <>
          <Button
            type="button"
            disabled={change.isPending}
            onClick={() =>
              change.mutate({
                action: 'assign',
                issueNumber: issue.number,
                expectedVersion: issue.version,
                assigneeId: issue.assigneeId === subject ? null : subject,
              })
            }
          >
            {issue.assigneeId === subject ? '解除自己的指派' : '指派給我'}
          </Button>
          {issue.closeReason ? (
            <Button
              type="button"
              disabled={change.isPending}
              onClick={() =>
                change.mutate({
                  action: 'reopen',
                  issueNumber: issue.number,
                  expectedVersion: issue.version,
                })
              }
            >
              重開 Issue
            </Button>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const reason = new FormData(event.currentTarget).get('reason')
                if (reason === 'completed' || reason === 'not_planned' || reason === 'duplicate') {
                  change.mutate({
                    action: 'close',
                    issueNumber: issue.number,
                    expectedVersion: issue.version,
                    reason,
                  })
                }
              }}
            >
              <label>
                結案理由
                <NativeSelect name="reason">
                  {Object.entries(labels).map(([key, label]) => (
                    <NativeSelectOption key={key} value={key}>
                      {label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button type="submit" disabled={change.isPending}>
                關閉 Issue
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  )
  if (issueNumber !== undefined) {
    const issue = query.data.issues.find((entry) => entry.number === issueNumber)
    if (!issue) return <p role="status">找不到可存取的 Issue。</p>
    return (
      <IssueDetail
        issue={issue}
        subject={subject}
        ownerId={ownerId}
        repositoryId={repositoryId}
        canTriage={canManage}
        canWrite={canWrite && !archived}
        archived={archived}
        renderRelation={renderRelation}
        renderEvidence={renderEvidence}
        renderMentionPicker={renderMentionPicker}
        change={change}
        actions={actions(issue)}
      />
    )
  }
  return (
    <IssueList
      subject={subject}
      ownerId={ownerId}
      repositoryId={repositoryId}
      archived={archived}
      list={list}
      source={query.data.issues}
      renderIssueLink={renderIssueLink}
      renderMentionPicker={renderMentionPicker}
      actions={actions}
      change={change}
    />
  )
}

function useIssueChange(
  subject: string,
  ownerId: string,
  repositoryId: string,
  onIssueChanged: IssueProps['onIssueChanged'],
) {
  const client = useQueryClient()
  const queryKey = repositoryKeys.issues(subject, ownerId, repositoryId)
  return useMutation({
    mutationFn: (command: Exclude<IssueCommand, { action: 'create' }>) =>
      writeIssue(subject, ownerId, repositoryId, command),
    onSettled: async () => {
      await Promise.all([client.invalidateQueries({ queryKey }), onIssueChanged?.()])
    },
  })
}

function IssueList({
  subject,
  ownerId,
  repositoryId,
  archived,
  list,
  source,
  renderIssueLink,
  renderMentionPicker,
  actions,
  change,
}: Pick<
  IssueProps,
  | 'subject'
  | 'ownerId'
  | 'repositoryId'
  | 'archived'
  | 'list'
  | 'renderIssueLink'
  | 'renderMentionPicker'
> & {
  source: Issue[]
  actions: (issue: Issue) => ReactNode
  change: ReturnType<typeof useIssueChange>
}) {
  const client = useQueryClient()
  const queryKey = repositoryKeys.issues(subject, ownerId, repositoryId)
  const [createOpen, setCreateOpen] = useState(false)
  const createTrigger = useRef<HTMLButtonElement>(null)
  const draftId = useId()
  const scrollRef = useRef<HTMLDivElement>(null)
  const [showAll, setShowAll] = useState(false)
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
  const view = list?.view ?? 'all'
  const term = list?.term ?? ''
  const closed = list?.closed ?? false
  const now = view === 'recent' ? Date.now() : 0
  const { issues, openCount, closedCount } = useMemo(
    () => selectIssueView(source, subject, { view, term, closed }, now),
    [source, subject, view, term, closed, now],
  )
  const table = useReactTable({
    data: issues,
    columns: issueColumns,
    getRowId: (issue) => issue.id,
    getCoreRowModel: getCoreRowModel(),
    autoResetExpanded: false,
    autoResetPageIndex: false,
  })
  const rows = table.getRowModel().rows
  const windowed = rows.length > 60 && !showAll
  const virtual = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    getItemKey: useCallback((index: number) => rows[index]!.id, [rows]),
    estimateSize: () => 76,
    overscan: 6,
    enabled: windowed,
  })
  const visible = windowed
    ? virtual.getVirtualItems().map((item) => ({ row: rows[item.index]!, item }))
    : rows.map((row) => ({ row, item: undefined }))
  return (
    <section
      aria-label="Repository Issues"
      className="repository-issues issue-directory grid gap-3 text-sm"
    >
      <h2 className="text-lg font-semibold">{list?.heading ?? 'Issues'}</h2>
      {!archived && (
        <Collapsible open={createOpen} onOpenChange={setCreateOpen} className="issue-create">
          <CollapsibleTrigger
            render={<Button ref={createTrigger} className="ms-auto flex w-fit" />}
          >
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
                <Button
                  className="w-fit"
                  type="submit"
                  disabled={create.isPending || !title.trim()}
                >
                  建立 Issue
                </Button>
                {create.isError && (
                  <FieldError>{failureText(create.error)} 可重試同一筆請求。</FieldError>
                )}
              </FieldGroup>
            </form>
          </CollapsibleContent>
        </Collapsible>
      )}
      {list && (
        <>
          <form
            key={list.term}
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              list.onTerm(String(new FormData(event.currentTarget).get('q') ?? '').trim())
            }}
          >
            <InputGroup className="min-w-40 flex-1">
              <InputGroupInput
                name="q"
                type="search"
                aria-label="搜尋 Issue"
                placeholder="搜尋標題或 #編號"
                maxLength={128}
                defaultValue={list.term}
              />
              <InputGroupAddon>
                <Search aria-hidden="true" />
              </InputGroupAddon>
            </InputGroup>
            <Button type="submit" variant="outline">
              搜尋
            </Button>
          </form>
          <div className="repository-tabs resource-list-toolbar">
            {list.view === 'recent' ? (
              <p className="px-2 text-sm">最近 7 天 · {issues.length} 筆 · 最近更新優先</p>
            ) : (
              <ButtonGroup aria-label="Issue 狀態">
                <Button
                  type="button"
                  variant={list.closed ? 'outline' : 'default'}
                  aria-pressed={!list.closed}
                  onClick={() => list.onState(false)}
                >
                  Open · {openCount}
                </Button>
                <Button
                  type="button"
                  variant={list.closed ? 'default' : 'outline'}
                  aria-pressed={list.closed}
                  onClick={() => list.onState(true)}
                >
                  Closed · {closedCount}
                </Button>
              </ButtonGroup>
            )}
          </div>
        </>
      )}
      {issues.length === 0 && (
        <Empty role="status" className="border">
          <EmptyHeader>
            <EmptyTitle>{list ? '沒有符合此條件的 Issue。' : '尚無 Issue'}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      {rows.length > 60 && (
        <Button variant="outline" onClick={() => setShowAll(!showAll)}>
          {showAll ? '使用捲動清單' : '顯示完整清單'}
        </Button>
      )}
      <div
        className="resource-list"
        hidden={rows.length === 0}
        ref={scrollRef}
        style={windowed ? { maxHeight: '65vh', overflowY: 'auto' } : undefined}
      >
        <ul style={windowed ? { height: virtual.getTotalSize(), position: 'relative' } : undefined}>
          {visible.map(({ row, item }) => {
            const issue = row.original
            const title = row.getValue<string>('title')
            const status = issue.closeReason ? labels[issue.closeReason] : '開啟'
            const StatusIcon = !issue.closeReason
              ? CircleDot
              : issue.closeReason === 'completed'
                ? CircleCheck
                : CircleSlash
            return (
              <li
                key={row.id}
                data-index={row.index}
                ref={windowed ? virtual.measureElement : undefined}
                aria-posinset={row.index + 1}
                aria-setsize={rows.length}
                style={
                  item
                    ? {
                        position: 'absolute',
                        top: 0,
                        insetInline: 0,
                        transform: 'translateY(' + item.start + 'px)',
                      }
                    : undefined
                }
                className="issue-row resource-list-row"
              >
                <div className="issue-row-summary">
                  <Button
                    className="issue-row-toggle"
                    type="button"
                    aria-label={`#${issue.number} ${title} · ${status}`}
                    aria-expanded={row.getIsExpanded()}
                    onClick={() => {
                      table.setExpanded(row.getIsExpanded() ? {} : { [row.id]: true })
                      change.reset()
                    }}
                  >
                    <StatusIcon
                      aria-hidden="true"
                      className="issue-state-icon"
                      data-state={issue.closeReason ?? 'open'}
                    />
                    <span className="issue-row-text">
                      <span className="issue-row-title">{title}</span>
                      <span className="issue-row-meta">
                        <span>
                          #{issue.number} · {status}
                        </span>
                        {list?.view === 'recent' && issue.updatedAt !== undefined && (
                          <time dateTime={new Date(issue.updatedAt).toISOString()}>
                            更新於 {activityDate.format(issue.updatedAt)}
                          </time>
                        )}
                      </span>
                    </span>
                  </Button>
                  {renderIssueLink?.(issue.number)}
                </div>
                {row.getIsExpanded() && (
                  <div className="issue-row-expanded">
                    {issue.body && <p className="whitespace-pre-wrap">{issue.body}</p>}
                    {change.isError && <p role="alert">{failureText(change.error)}</p>}
                    {actions(issue)}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

function IssueDetail({
  issue,
  canTriage,
  subject,
  ownerId,
  repositoryId,
  canWrite,
  archived,
  renderRelation,
  renderEvidence,
  renderMentionPicker,
  change,
  actions,
}: Pick<
  IssueProps,
  | 'subject'
  | 'ownerId'
  | 'repositoryId'
  | 'archived'
  | 'renderRelation'
  | 'renderEvidence'
  | 'renderMentionPicker'
> & {
  issue: Issue
  canTriage: boolean
  canWrite: boolean
  actions: ReactNode
  change: ReturnType<typeof useIssueChange>
}) {
  const [commentId, setCommentId] = useState(() => crypto.randomUUID())
  const reply = useForm({
    defaultValues: { comment: '' },
    onSubmit: ({ value }) => {
      if (!value.comment.trim() || change.isPending) return
      change.mutate(
        {
          action: 'comment',
          issueNumber: issue.number,
          body: value.comment,
          requestId: commentId,
        },
        {
          onSuccess: () => {
            reply.reset()
            setCommentId(crypto.randomUUID())
          },
        },
      )
    },
  })
  const comment = useStore(reply.store, (state) => state.values.comment)
  return (
    <section
      aria-label="Repository Issues"
      className="repository-issues issue-detail grid gap-2 text-sm"
    >
      <h2 className="text-lg font-semibold">
        #{issue.number} {issue.title} · {issue.closeReason ? labels[issue.closeReason] : '開啟'}
      </h2>
      {issue.body && <p className="whitespace-pre-wrap">{issue.body}</p>}
      <section aria-label="Issue 留言">
        <p>參與者 · {issue.participants?.join('、') || '尚無紀錄'}</p>
        {issue.comments?.map((c) => (
          <p key={c.id} className="whitespace-pre-wrap">
            {c.body}
          </p>
        ))}
        {!archived && (
          <>
            {renderMentionPicker?.((id) => {
              reply.setFieldValue('comment', appendMention(comment, id))
              setCommentId(crypto.randomUUID())
            })}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void reply.handleSubmit()
              }}
            >
              <label>
                Issue 留言內容
                <Textarea
                  value={comment}
                  required
                  maxLength={8192}
                  disabled={change.isPending}
                  onChange={(e) => {
                    reply.setFieldValue('comment', e.target.value)
                    setCommentId(crypto.randomUUID())
                  }}
                />
              </label>
              <Button type="submit" disabled={change.isPending || !comment.trim()}>
                新增 Issue 留言
              </Button>
            </form>
          </>
        )}
      </section>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      <div className="issue-panels">
        {renderEvidence && (
          <IssueEvidenceReferences
            issue={issue}
            subject={subject}
            ownerId={ownerId}
            canManage={canWrite}
            renderEvidence={renderEvidence}
          />
        )}
        <RepositoryLabels
          scope={{ subject, repositoryId }}
          canWrite={canWrite}
          target={{ kind: 'issue', id: issue.id }}
        />
        <RepositoryMilestones
          scope={{ subject, repositoryId }}
          canWrite={canWrite}
          issueId={issue.id}
        />
        {renderRelation && (
          <IssueRelations
            issue={issue}
            subject={subject}
            canManage={canTriage}
            renderRelation={renderRelation}
          />
        )}
      </div>
      {actions}
    </section>
  )
}
