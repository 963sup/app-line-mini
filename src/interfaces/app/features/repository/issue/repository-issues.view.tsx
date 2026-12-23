import { Participants } from '../repository-participants.view'
import type { timelineRows } from '../views/repository-issue-timeline.model'
import { useRepository } from '../repository-use-repository.model'
import { formText } from '@/interfaces/shadcn/lib/form-text'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { ButtonGroup } from '@/interfaces/shadcn/components/ui/button-group'
import { Empty, EmptyHeader, EmptyTitle } from '@/interfaces/shadcn/components/ui/empty'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/interfaces/shadcn/components/ui/input-group'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { MarkdownField } from '../repository-markdown-field.view'
import { RepositoryMarkdown } from '../repository-markdown.view'
import { CommentContent } from '../repository-comment-controls.view'
import { Pencil, Search } from 'lucide-react'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { useForm, useSelector } from '@tanstack/react-form'
import './repository-issues.css'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { issueListOptions } from '../sources/repository-issue-requests.model'
import type { IssueDisplay } from '../sources/repository-issue-requests.model'
import type { IssueCommand } from '../commands/repository-write-issue.model'

import { RepositoryMilestones } from '../milestone/repository-milestones.view'
import { RepositoryLabels } from '../label/repository-labels.view'
import { WorkGraph } from './repository-work-graph.view'
import { IssueRelations } from './repository-issue-relations.view'
import { Button } from '../../../../shadcn/components/ui/button'
import {
  isIssueCloseReason,
  selectIssueView,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type { IssueView } from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type {
  Issue,
  IssueEvidence,
  IssueRelation,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { IssueEvidenceReferences } from './repository-issue-evidence.view'

import { IssueCreateForm } from './repository-issue-create-form.view'

import { IssueStateIcon, issueCloseLabels, issueStateLabel } from './repository-issue-state.view'
import { IssueRows } from './repository-issue-rows.view'

type IssueProps = {
  canWrite: boolean
  repositoryId: string
  subject: string
  ownerId: string
  renderIssueActions?: (issueId: string, sourceBlock?: Issue['sourceBlock']) => ReactNode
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
  const query = useRepository().useView(issueNumber === undefined ? 'issues' : 'timeline', options)
  const change = useIssueChange(subject, ownerId, repositoryId, issueNumber, onIssueChanged)
  if (query.isPending) return <p role="status">{m.loading_issues()}</p>
  if (issueNumber !== undefined && query.error instanceof Response && query.error.status === 404)
    return <p role="status">{m.issue_unavailable()}</p>
  if (query.isError)
    return <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
  const canManage = query.data.canManage && !archived
  const actions = (issue: Issue) => (
    <div className="issue-actions">
      {renderIssueActions?.(issue.id, issue.sourceBlock)}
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
                if (isIssueCloseReason(reason)) {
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
      key={JSON.stringify([subject, ownerId, repositoryId])}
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
  const repository = useRepository()
  const queryKey = repository.sources.issueView(subject, ownerId, repositoryId, issueNumber)
  return repository.useCommand('issue.change', {
    mutationKey: [...queryKey, 'change'],
    mutationFn: (command: Exclude<IssueCommand, { action: 'create' }>) =>
      repository.execute(repository.commands.issue, { subject, ownerId, repositoryId }, command),
    onSettled: () => onIssueChanged?.(),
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
  source: Array<IssueDisplay>
  actions: (issue: Issue) => ReactNode
  change: ReturnType<typeof useIssueChange>
}) {
  const view = list?.view ?? 'all'
  const term = list?.term ?? ''
  const closed = list?.closed ?? false
  const now = view === 'recent' ? Date.now() : 0
  const [label, setLabel] = useState('')
  const [milestone, setMilestone] = useState('')
  const [person, setPerson] = useState('')
  const [order, setOrder] = useState('')
  const {
    issues,
    openCount,
    closedCount,
    labels: labelOptions,
    milestones: milestoneOptions,
    people: assigneeOptions,
  } = useMemo(() => {
    const labels = new Map<string, string>()
    const milestones = new Map<string, string>()
    const people = new Set<string>()
    for (const row of source) {
      for (const tag of row.labels ?? []) labels.set(String(tag.id), tag.name)
      if (row.milestone) milestones.set(String(row.milestone.number), row.milestone.title)
      if (row.assignee?.login) people.add(row.assignee.login)
    }
    const filtered = source.filter(
      (row) =>
        (!label || row.labels?.some((tag) => String(tag.id) === label)) &&
        (!milestone || String(row.milestone?.number) === milestone) &&
        (!person || (person === ':none' ? !row.assigneeId : row.assignee?.login === person)),
    )
    const result = selectIssueView(filtered, subject, { view, term, closed }, now)
    const ordered = [...result.issues]
    if (order === 'oldest') ordered.sort((a, b) => a.number - b.number)
    if (order === 'newest') ordered.sort((a, b) => b.number - a.number)
    if (order === 'comments')
      ordered.sort((a, b) => (b.commentCount ?? 0) - (a.commentCount ?? 0) || b.number - a.number)
    return { ...result, issues: ordered, labels, milestones, people }
  }, [source, subject, view, term, closed, now, label, milestone, person, order])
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
            className="flex flex-wrap items-center gap-2"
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
            <Button type="submit" variant="outline">
              {m.search_button()}
            </Button>
          </form>
          <div className="repo-toolbar resource-list-toolbar">
            {list.view === 'recent' ? (
              <p className="px-2 text-sm">{m.recent_issue_count({ count: issues.length })}</p>
            ) : (
              <ButtonGroup aria-label={m.issue_status()}>
                <Button
                  size="sm"
                  type="button"
                  variant={list.closed ? 'ghost' : 'secondary'}
                  aria-pressed={!list.closed}
                  onClick={() => list.onState(false)}
                >
                  {m.open_count({ count: openCount })}
                </Button>
                <Button
                  size="sm"
                  type="button"
                  variant={list.closed ? 'secondary' : 'ghost'}
                  aria-pressed={list.closed}
                  onClick={() => list.onState(true)}
                >
                  {m.closed_count({ count: closedCount })}
                </Button>
              </ButtonGroup>
            )}
            <div className="repo-toolbar ms-auto">
              <NativeSelect
                aria-label={m.labels_nav()}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              >
                <NativeSelectOption value="">{m.repo_filter_label()}</NativeSelectOption>
                {[...labelOptions].map(([id, name]) => (
                  <NativeSelectOption key={id} value={id}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={m.milestones_nav()}
                value={milestone}
                onChange={(e) => setMilestone(e.target.value)}
              >
                <NativeSelectOption value="">{m.repo_filter_milestone()}</NativeSelectOption>
                {[...milestoneOptions].map(([id, name]) => (
                  <NativeSelectOption key={id} value={id}>
                    {name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={m.repo_all_people()}
                value={person}
                onChange={(e) => setPerson(e.target.value)}
              >
                <NativeSelectOption value="">{m.repo_all_people()}</NativeSelectOption>
                <NativeSelectOption value=":none">{m.unassigned()}</NativeSelectOption>
                {[...assigneeOptions].map((login) => (
                  <NativeSelectOption key={login} value={login}>
                    @{login}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
              <NativeSelect
                aria-label={m.sort()}
                value={order}
                onChange={(e) => setOrder(e.target.value)}
              >
                <NativeSelectOption value="">{m.repo_order()}</NativeSelectOption>
                <NativeSelectOption value="newest">{m.repo_newest()}</NativeSelectOption>
                <NativeSelectOption value="oldest">{m.repo_oldest()}</NativeSelectOption>
                <NativeSelectOption value="comments">{m.repo_most_comments()}</NativeSelectOption>
              </NativeSelect>
            </div>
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
  issue: IssueDisplay & { timeline: ReturnType<typeof timelineRows> }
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
  const comment = useSelector(reply.store, (state) => state.values.comment)
  const timeline = issue.timeline
  return (
    <section
      aria-label="Repository Issues"
      className="repository-issues issue-detail grid gap-4 text-sm"
    >
      <header className="flex flex-wrap items-center gap-2 border-b pb-3">
        <h2 className="min-w-0 font-semibold">
          {issue.title} <span className="font-normal text-muted-foreground">#{issue.number}</span>
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium">
          <IssueStateIcon reason={issue.closeReason} />
          {issueStateLabel(issue.closeReason)}
        </span>
      </header>
      <div className="issue-layout">
        <div className="grid min-w-0 content-start gap-4">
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
                  onChange={(event) =>
                    setContentDraft({ ...contentDraft, title: event.target.value })
                  }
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
              <div className="flex flex-wrap items-center gap-2">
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
          <section className="issue-conversation" aria-label={m.issue_comment()}>
            <Participants
              authorName={issue.user?.login}
              author={issue.createdBy}
              actors={issue.participants ?? []}
            />
            <ol aria-label={m.issue_timeline()} className="grid gap-2 border-s ps-3 empty:hidden">
              {timeline.map((entry) => {
                const c = entry.kind === 'comment' ? entry.comment : undefined
                return (
                  <li
                    key={entry.kind + ':' + entry.id}
                    className={
                      entry.kind === 'comment' ? 'ui-panel grid gap-1' : 'grid gap-1 px-3 py-2'
                    }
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
                    {c ? (
                      <CommentContent
                        kind="issue"
                        comment={c}
                        editable={!archived && c.authorId === subject}
                        moderatable={!archived && canWrite && c.authorId !== subject}
                        reactionsWritable={!archived}
                        pending={change.isPending}
                        renderMentionPicker={renderMentionPicker}
                        change={(command) =>
                          change.mutate({ ...command, issueNumber: issue.number })
                        }
                      />
                    ) : (
                      entry.kind === 'event' && (
                        <p className="whitespace-pre-wrap break-words">
                          {describeIssueTimeline(entry.event)}
                        </p>
                      )
                    )}
                  </li>
                )
              })}
            </ol>
            {!archived && (
              <>
                <form
                  className="grid min-w-0 gap-3 border-t pt-3"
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
                    className="justify-self-end"
                    disabled={change.isPending || !comment.trim()}
                  >
                    {m.add_issue_comment()}
                  </Button>
                </form>
              </>
            )}
          </section>
          {change.isError && <p role="alert">{failureText(change.error)}</p>}
          {actions}
        </div>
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
            <WorkGraph
              subject={subject}
              issue={issue}
              renderRelation={renderRelation}
              renderEvidence={renderEvidence}
            />
          )}
          {renderRelation && (
            <IssueRelations
              issue={issue}
              subject={subject}
              canManage={canTriage}
              renderRelation={renderRelation}
            />
          )}
        </div>
      </div>
    </section>
  )
}
