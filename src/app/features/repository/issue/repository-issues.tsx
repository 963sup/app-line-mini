import { formText } from '@/shadcn/lib/form-text'
import { useCollaborationUpdates } from '../live'
import { formatDateTime } from '@/app/i18n/formatting'
import * as m from '@/app/i18n/generated/messages.js'
import { ButtonGroup } from '@/shadcn/components/ui/button-group'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/shadcn/components/ui/collapsible'
import { Empty, EmptyHeader, EmptyTitle } from '@/shadcn/components/ui/empty'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shadcn/components/ui/input-group'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { MarkdownField } from '../markdown-field'
import { RepositoryMarkdown } from '../repository-markdown'
import { CommentHistory } from '../comment-history'
import { CommentReactions } from '../comment-reactions'
import { Pencil, Search } from 'lucide-react'
import { Input } from '@/shadcn/components/ui/input'
import { useForm, useStore } from '@tanstack/react-form'
import './repository-issues.css'
import { failureText } from '@/app/feedback/failure-text'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { issueListOptions, writeIssue } from './issue-queries'
import type { IssueCommand } from './issue-queries'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { refreshIssue } from './refresh-issue'
import { repositoryKeys } from '../query-keys'
import { RepositoryMilestones } from '../milestone/repository-milestones'
import { RepositoryLabels } from '../label/repository-labels'
import { IssueRelations } from './issue-relations'
import { Button } from '../../../../shadcn/components/ui/button'
import { selectIssueView } from '../../../../contexts/repository/contracts/client.ts'
import type { IssueView } from '../../../../contexts/repository/contracts/client.ts'
import type {
  Issue,
  IssueEvidence,
  IssueRelation,
} from '../../../../contexts/repository/contracts/client'
import { IssueEvidenceReferences } from './issue-evidence'

import { IssueCreateForm } from './issue-create-form'

import { IssueRows, issueCloseLabels } from './issue-rows'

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
  evidencePicker?: ReactNode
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
  evidencePicker,
  renderRelation,
}: IssueProps) {
  const options = issueListOptions(subject, ownerId, repositoryId, issueNumber)
  const query = useQuery(options)
  useCollaborationUpdates(subject, repositoryId, options.queryKey)
  const change = useIssueChange(subject, ownerId, repositoryId, issueNumber, onIssueChanged)
  if (query.isPending) return <p role="status">{m.loading_issues()}</p>
  if (issueNumber !== undefined && query.error instanceof Response && query.error.status === 404)
    return <p role="status">{m.issue_unavailable()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" type="button" onClick={() => void query.refetch()}>
          {m.retry()}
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
            size="sm"
            variant="outline"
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
            {issue.assigneeId === subject ? m.unassign_self() : m.assigned_to_me()}
          </Button>
          {issue.closeReason ? (
            <Button
              size="sm"
              variant="outline"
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
              {m.reopen_issue()}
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
                {m.closure_reason()}
                <NativeSelect name="reason">
                  {Object.entries(issueCloseLabels).map(([key, label]) => (
                    <NativeSelectOption key={key} value={key}>
                      {label()}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </label>
              <Button size="sm" variant="outline" type="submit" disabled={change.isPending}>
                {m.close_issue_action()}
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  )
  if (issueNumber !== undefined) {
    const issue = query.data.issues.find((entry) => entry.number === issueNumber)
    if (!issue) return <p role="status">{m.issue_unavailable()}</p>
    return (
      <IssueDetail
        key={issue.id}
        issue={issue}
        subject={subject}
        ownerId={ownerId}
        repositoryId={repositoryId}
        canTriage={canManage}
        canWrite={canWrite && !archived}
        archived={archived}
        renderRelation={renderRelation}
        renderEvidence={renderEvidence}
        evidencePicker={evidencePicker}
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
  issueNumber: number | undefined,
  onIssueChanged: IssueProps['onIssueChanged'],
) {
  const client = useQueryClient()
  const queryKey = repositoryKeys.issues(subject, ownerId, repositoryId)
  return useMutation({
    mutationKey: [...queryKey, issueNumber ?? null, 'change'],
    mutationFn: (command: Exclude<IssueCommand, { action: 'create' }>) =>
      writeIssue(subject, ownerId, repositoryId, command),
    onSettled: async (_, __, command) => {
      await Promise.all([
        refreshIssue(client, subject, ownerId, repositoryId, command.action),
        onIssueChanged?.(),
      ])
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
  source: Array<Issue>
  actions: (issue: Issue) => ReactNode
  change: ReturnType<typeof useIssueChange>
}) {
  const view = list?.view ?? 'all'
  const term = list?.term ?? ''
  const closed = list?.closed ?? false
  const now = view === 'recent' ? Date.now() : 0
  const { issues, openCount, closedCount } = useMemo(
    () => selectIssueView(source, subject, { view, term, closed }, now),
    [source, subject, view, term, closed, now],
  )
  return (
    <section
      aria-label="Repository Issues"
      className="repository-issues issue-directory grid gap-3 text-sm"
    >
      <h2 className="text-lg font-semibold">{list?.heading ?? m.issues_nav()}</h2>
      {!archived && (
        <IssueCreateForm
          key={JSON.stringify([subject, ownerId, repositoryId])}
          subject={subject}
          ownerId={ownerId}
          repositoryId={repositoryId}
          renderMentionPicker={renderMentionPicker}
        />
      )}
      {list && (
        <>
          <form
            key={list.term}
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              list.onTerm(formText(new FormData(event.currentTarget).get('q')).trim())
            }}
          >
            <InputGroup className="min-w-40 flex-1">
              <InputGroupInput
                name="q"
                type="search"
                aria-label={m.search_issue()}
                placeholder={m.search_title_number()}
                maxLength={128}
                defaultValue={list.term}
              />
              <InputGroupAddon>
                <Search aria-hidden="true" />
              </InputGroupAddon>
            </InputGroup>
            <Button size="sm" type="submit" variant="outline">
              {m.search_button()}
            </Button>
          </form>
          <div className="repository-tabs resource-list-toolbar">
            {list.view === 'recent' ? (
              <p className="px-2 text-sm">{m.recent_issue_count({ count: issues.length })}</p>
            ) : (
              <ButtonGroup aria-label={m.issue_status()}>
                <Button
                  size="sm"
                  type="button"
                  variant={list.closed ? 'outline' : 'default'}
                  aria-pressed={!list.closed}
                  onClick={() => list.onState(false)}
                >
                  Open · {openCount}
                </Button>
                <Button
                  size="sm"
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
            <EmptyTitle>{list ? m.no_matching_issues() : m.no_issues()}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )}
      <IssueRows
        issues={issues}
        showActivityDate={view === 'recent'}
        renderIssueLink={renderIssueLink}
        actions={actions}
        resetChange={change.reset}
        isError={change.isError}
        error={change.error}
      />
    </section>
  )
}

/** Render only recorded timeline facts using the source event vocabulary. */
function describeIssueTimeline(event: NonNullable<Issue['timelineEvents']>[number]) {
  switch (event.type) {
    case 'issue.assigned':
      return '指派給 ' + event.recipientId
    case 'issue.unassigned':
      return '解除指派 ' + event.recipientId
    case 'issue.closed':
      return '關閉 Issue · ' + issueCloseLabels[event.reason]()
    case 'issue.edited':
      return '編輯 Issue · 內容版次 ' + event.contentRevision
    case 'issue.reopened':
      return '重開 Issue'
    case 'issue.labeled':
      return '新增標籤 · ' + event.labelName
    case 'issue.unlabeled':
      return '移除標籤 · ' + event.labelName
    case 'issue.milestoned':
      return '指派里程碑 · ' + (event.milestoneName ?? event.milestoneId)
    case 'issue.demilestoned':
      return '移除里程碑 · ' + (event.milestoneName ?? event.milestoneId)
  }
}

/** 工作詳情維持平面留言順序，管理操作沿用來源契約。 */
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
  evidencePicker,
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
  | 'evidencePicker'
  | 'renderMentionPicker'
> & {
  issue: Issue
  canTriage: boolean
  canWrite: boolean
  actions: ReactNode
  change: ReturnType<typeof useIssueChange>
}) {
  const [contentDraft, setContentDraft] = useState<{
    title: string
    body: string
    revision: number
  }>()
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
  // Retain the published comment list; merge only recorded facts for the detail timeline.
  const timeline = [
    ...(issue.comments ?? []).map((entry) => ({
      kind: 'comment' as const,
      id: entry.id,
      at: entry.createdAt,
      actorId: entry.authorId,
      body: entry.body,
      comment: entry,
    })),
    ...(issue.timelineEvents ?? []).map((event) => ({
      kind: 'event' as const,
      id: event.id,
      at: event.occurredAt,
      actorId: event.actorId,
      body: describeIssueTimeline(event),
    })),
  ].sort(
    (a, b) =>
      (a.at ?? Number.MAX_SAFE_INTEGER) - (b.at ?? Number.MAX_SAFE_INTEGER) ||
      a.kind.localeCompare(b.kind) ||
      a.id.localeCompare(b.id),
  )
  return (
    <section
      aria-label="Repository Issues"
      className="repository-issues issue-detail grid gap-2 text-sm"
    >
      <h2 className="text-lg font-semibold">
        #{issue.number} {issue.title} ·{' '}
        {issue.closeReason ? issueCloseLabels[issue.closeReason]() : m.open()}
      </h2>
      {contentDraft && issue.canEditContent && !archived ? (
        <form
          className="grid gap-2 ui-panel"
          onSubmit={(event) => {
            event.preventDefault()
            change.mutate(
              {
                action: 'edit',
                issueNumber: issue.number,
                expectedContentRevision: contentDraft.revision,
                title: contentDraft.title,
                body: contentDraft.body,
              },
              { onSuccess: () => setContentDraft(undefined) },
            )
          }}
        >
          <label>
            {m.issue_new_title()}
            <Input
              required
              maxLength={512}
              value={contentDraft.title}
              disabled={change.isPending}
              onChange={(event) => setContentDraft({ ...contentDraft, title: event.target.value })}
            />
          </label>
          <MarkdownField
            label={m.issue_new_body()}
            required={false}
            disabled={change.isPending}
            value={contentDraft.body}
            onValueChange={(body) => setContentDraft({ ...contentDraft, body })}
            renderMentionPicker={renderMentionPicker}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="default"
              data-operation-id="repository.issue.edit"
              type="submit"
              disabled={change.isPending || !contentDraft.title.trim()}
            >
              {m.save_issue_content()}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={change.isPending}
              onClick={() => setContentDraft(undefined)}
            >
              {m.cancel()}
            </Button>
          </div>
        </form>
      ) : (
        <>
          {issue.body && <RepositoryMarkdown label={m.issue_body()} content={issue.body} />}
          {!archived && issue.canEditContent && (
            <Button
              data-operation-id="repository.issue.edit"
              type="button"
              variant="outline"
              size="sm"
              className="w-fit"
              disabled={change.isPending}
              onClick={() =>
                setContentDraft({
                  title: issue.title,
                  body: issue.body ?? '',
                  revision: issue.contentRevision ?? 1,
                })
              }
            >
              <Pencil aria-hidden="true" /> {m.edit_issue()}
            </Button>
          )}
        </>
      )}
      {!!issue.contentHistory?.length && (
        <details className="ui-panel">
          <summary>{m.issue_content_revisions()}</summary>
          <ul className="grid gap-2">
            {issue.contentHistory.map((revision) => (
              <li key={revision.revision} className="grid gap-1">
                <p className="text-xs text-muted-foreground">
                  {m.revision()} {revision.revision} · {revision.replacedBy} ·{' '}
                  {formatDateTime(revision.replacedAt)}
                </p>
                <p>{revision.title}</p>
                {revision.body && (
                  <RepositoryMarkdown label={m.issue_old_body()} content={revision.body} />
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      <section aria-label={m.issue_comment()}>
        <p>{m.issue_participants({ names: issue.participants?.join('、') || m.no_records() })}</p>
        <ol aria-label={m.issue_timeline()} className="grid gap-2 border-s ps-3">
          {timeline.map((entry) => (
            <li
              key={entry.kind + ':' + entry.id}
              className={entry.kind === 'comment' ? 'ui-panel grid gap-1' : 'grid gap-1 px-3 py-2'}
            >
              <p className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                <span>
                  {entry.kind === 'comment' ? m.author() : m.actor()}：
                  {entry.actorId || m.unknown()}
                </span>
                {entry.at === undefined ? (
                  <span>{m.unknown_time()}</span>
                ) : (
                  <time dateTime={new Date(entry.at).toISOString()}>
                    {formatDateTime(entry.at)}
                  </time>
                )}
              </p>
              {entry.kind === 'comment' && entry.comment.deleted ? (
                <p className="text-muted-foreground">
                  {entry.comment.moderated ? m.comment_removed_by_moderator() : m.comment_deleted()}
                </p>
              ) : entry.kind === 'comment' ? (
                <RepositoryMarkdown label={m.issue_comment_body()} content={entry.body} />
              ) : (
                <p className="whitespace-pre-wrap break-words">{entry.body}</p>
              )}
              {entry.kind === 'comment' &&
                !entry.comment.deleted &&
                entry.comment.updatedAt !== undefined && (
                  <span className="text-xs text-muted-foreground">{m.edited()}</span>
                )}
              {entry.kind === 'comment' && !entry.comment.deleted && (
                <CommentHistory version={entry.comment.version} history={entry.comment.history} />
              )}
              {entry.kind === 'comment' && entry.comment.deleted && entry.comment.deletedBy && (
                <span className="text-xs text-muted-foreground">
                  {m.removed_by()}
                  {entry.comment.deletedBy}
                </span>
              )}
              {entry.kind === 'comment' &&
                !archived &&
                canWrite &&
                !entry.comment.deleted &&
                entry.comment.authorId !== subject && (
                  <Collapsible key={'moderate:' + entry.id + ':' + (entry.comment.version ?? 1)}>
                    <CollapsibleTrigger
                      render={<Button type="button" variant="outline" size="sm" />}
                    >
                      {m.manage_comments()}
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <Button
                        size="sm"
                        type="button"
                        variant="destructive"
                        disabled={change.isPending}
                        data-operation-id="repository.issueComment.moderate"
                        onClick={() =>
                          change.mutate({
                            action: 'moderate-comment',
                            issueNumber: issue.number,
                            commentId: entry.id,
                            expectedVersion: entry.comment.version ?? 1,
                          })
                        }
                      >
                        {m.confirm_moderate_issue_comment()}
                      </Button>
                    </CollapsibleContent>
                  </Collapsible>
                )}
              {entry.kind === 'comment' && !entry.comment.deleted && (
                <CommentReactions
                  reactions={entry.comment.reactions}
                  writable={!archived}
                  pending={change.isPending}
                  operationIds={{
                    add: 'repository.issueCommentReaction.add',
                    remove: 'repository.issueCommentReaction.remove',
                  }}
                  onChange={(reaction, remove) =>
                    change.mutate({
                      action: remove ? 'remove-reaction' : 'add-reaction',
                      issueNumber: issue.number,
                      commentId: entry.id,
                      reaction,
                    })
                  }
                />
              )}
              {entry.kind === 'comment' &&
                !archived &&
                !entry.comment.deleted &&
                entry.comment.authorId === subject && (
                  <Collapsible
                    key={entry.id + ':' + (entry.comment.version ?? 1)}
                    className="grid gap-2"
                  >
                    <CollapsibleTrigger
                      render={<Button type="button" variant="outline" size="sm" />}
                    >
                      {m.edit_delete_issue_comment()}
                    </CollapsibleTrigger>
                    <CollapsibleContent className="grid gap-2">
                      <form
                        className="grid gap-2"
                        onSubmit={(event) => {
                          event.preventDefault()
                          change.mutate({
                            action: 'edit-comment',
                            issueNumber: issue.number,
                            commentId: entry.id,
                            expectedVersion: entry.comment.version ?? 1,
                            body: formText(new FormData(event.currentTarget).get('body')),
                          })
                        }}
                      >
                        <MarkdownField
                          label={m.edit_issue_comment_content()}
                          name="body"
                          defaultValue={entry.body}
                          disabled={change.isPending}
                          renderMentionPicker={renderMentionPicker}
                        />
                        <Button
                          size="sm"
                          variant="default"
                          type="submit"
                          disabled={change.isPending}
                          data-operation-id="repository.issueComment.update"
                        >
                          {m.save_issue_comment()}
                        </Button>
                      </form>
                      <Button
                        size="sm"
                        type="button"
                        variant="destructive"
                        disabled={change.isPending}
                        data-operation-id="repository.issueComment.delete"
                        onClick={() =>
                          change.mutate({
                            action: 'delete-comment',
                            issueNumber: issue.number,
                            commentId: entry.id,
                            expectedVersion: entry.comment.version ?? 1,
                          })
                        }
                      >
                        {m.confirm_delete_issue_comment()}
                      </Button>
                    </CollapsibleContent>
                  </Collapsible>
                )}
            </li>
          ))}
        </ol>
        {!archived && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void reply.handleSubmit()
              }}
            >
              <MarkdownField
                label={m.issue_comment_content()}
                value={comment}
                disabled={change.isPending}
                renderMentionPicker={renderMentionPicker}
                onValueChange={(value) => {
                  reply.setFieldValue('comment', value)
                  setCommentId(crypto.randomUUID())
                }}
              />
              <Button
                size="sm"
                variant="default"
                type="submit"
                disabled={change.isPending || !comment.trim()}
              >
                {m.add_issue_comment()}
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
            evidencePicker={evidencePicker}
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
