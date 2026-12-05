import { failureText } from '../../../integrations/http/failure-text'
import { useState, type ReactNode } from 'react'
import { issueListOptions, writeIssue, type IssueCommand } from './issue-queries'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { RepositoryMilestones } from './repository-milestones'
import { RepositoryLabels } from './repository-labels'
import { IssueRelations } from './issue-relations'
import type { IssueRelation, IssueEvidence } from '../contracts/index'
import { IssueEvidenceReferences } from './issue-evidence'

const labels = { completed: '完成', not_planned: '不處理', duplicate: '重複' }

export function RepositoryIssues({
  repositoryId,
  subject,
  ownerId,
  renderIssueActions,
  onIssueChanged,
  issueNumber,
  archived,
  renderIssueLink,
  renderEvidence,
  renderRelation,
}: {
  repositoryId: string
  subject: string
  ownerId: string
  renderIssueActions?: (issueId: string) => ReactNode
  onIssueChanged?: () => Promise<void>
  issueNumber?: number
  archived?: boolean
  renderRelation?: (ref: IssueRelation) => ReactNode
  renderEvidence?: (ref: IssueEvidence) => ReactNode
  renderIssueLink?: (number: number) => ReactNode
}) {
  const client = useQueryClient()
  const options = issueListOptions(subject, ownerId, repositoryId)
  const { queryKey } = options
  const query = useQuery(options)
  const [title, setTitle] = useState('')
  const [requestId, setRequestId] = useState(() => crypto.randomUUID())
  const [selected, setSelected] = useState('')
  const create = useMutation({
    mutationFn: (draft: { requestId: string; title: string }) =>
      writeIssue(subject, repositoryId, {
        action: 'create',
        ...draft,
      }),
    onSuccess: async () => {
      setTitle('')
      setRequestId(crypto.randomUUID())
      await client.invalidateQueries({ queryKey })
    },
  })
  const change = useMutation({
    mutationFn: (command: Exclude<IssueCommand, { action: 'create' }>) =>
      writeIssue(subject, repositoryId, command),
    onSettled: async () => {
      await Promise.all([client.invalidateQueries({ queryKey }), onIssueChanged?.()])
    },
  })
  if (query.isPending) return <p role="status">載入 Issues…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <button type="button" onClick={() => void query.refetch()}>
          重試
        </button>
      </p>
    )
  const issues =
    issueNumber === undefined
      ? query.data.issues
      : query.data.issues.filter((issue) => issue.number === issueNumber)
  if (issueNumber !== undefined && !issues.length)
    return <p role="status">找不到可存取的 Issue。</p>
  return (
    <section aria-label="Repository Issues" className="grid gap-2 px-2 py-1 text-sm">
      {issueNumber === undefined && <h2 className="text-lg font-semibold">Issues</h2>}
      {issueNumber === undefined && !archived && (
        <details>
          <summary className="w-fit cursor-pointer rounded-md border px-3 py-2 text-sm font-medium">
            New issue
          </summary>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              const panel = event.currentTarget.closest('details')
              if (title.trim() && !create.isPending)
                create.mutate(
                  { title: title.trim(), requestId },
                  {
                    onSuccess: () => {
                      if (panel) panel.open = false
                    },
                  },
                )
            }}
          >
            <label>
              Issue 標題
              <input
                className="w-full rounded border px-2 py-1"
                value={title}
                required
                maxLength={512}
                disabled={create.isPending}
                onChange={(event) => {
                  setTitle(event.target.value)
                  if (create.isError) setRequestId(crypto.randomUUID())
                  create.reset()
                }}
              />
            </label>
            <button type="submit" disabled={create.isPending || !title.trim()}>
              建立 Issue
            </button>
            {create.isError && <p role="alert">{failureText(create.error)} 可重試同一筆請求。</p>}
          </form>
        </details>
      )}
      {issues.length === 0 && <p>尚無 Issue</p>}
      <ul>
        {issues.map((issue) => (
          <li key={issue.id} className="grid gap-1 border-t py-1">
            {issueNumber === undefined ? (
              <button
                type="button"
                aria-expanded={selected === issue.id}
                onClick={() => {
                  setSelected(selected === issue.id ? '' : issue.id)
                  change.reset()
                }}
              >
                #{issue.number} {issue.title} ·{' '}
                {issue.closeReason ? labels[issue.closeReason] : '開啟'}
              </button>
            ) : (
              <h2 className="text-lg font-semibold">
                #{issue.number} {issue.title} ·{' '}
                {issue.closeReason ? labels[issue.closeReason] : '開啟'}
              </h2>
            )}
            {issueNumber === undefined && renderIssueLink?.(issue.number)}
            {(issueNumber !== undefined || selected === issue.id) && (
              <>
                {issueNumber !== undefined && renderEvidence && (
                  <IssueEvidenceReferences
                    issue={issue}
                    subject={subject}
                    ownerId={ownerId}
                    canManage={query.data.canManage && !archived}
                    renderEvidence={renderEvidence}
                  />
                )}
                {issueNumber !== undefined && (
                  <RepositoryLabels
                    scope={{ subject, repositoryId }}
                    canWrite={query.data.canManage && !archived}
                    target={{ kind: 'issue', id: issue.id }}
                  />
                )}
                {issueNumber !== undefined && (
                  <RepositoryMilestones
                    scope={{ subject, repositoryId }}
                    canWrite={query.data.canManage && !archived}
                    issueId={issue.id}
                  />
                )}
                {issueNumber !== undefined && renderRelation && (
                  <IssueRelations
                    issue={issue}
                    subject={subject}
                    canManage={query.data.canManage && !archived}
                    renderRelation={renderRelation}
                  />
                )}
                {renderIssueActions?.(issue.id)}
                {query.data.canManage && !archived && (
                  <>
                    <button
                      type="button"
                      disabled={change.isPending}
                      onClick={() =>
                        change.mutate({
                          action: 'assign',
                          id: issue.id,
                          expectedVersion: issue.version,
                          assigneeId: issue.assigneeId === subject ? null : subject,
                        })
                      }
                    >
                      {issue.assigneeId === subject ? '解除自己的指派' : '指派給我'}
                    </button>
                    {issue.closeReason ? (
                      <button
                        type="button"
                        disabled={change.isPending}
                        onClick={() =>
                          change.mutate({
                            action: 'reopen',
                            id: issue.id,
                            expectedVersion: issue.version,
                          })
                        }
                      >
                        重開 Issue
                      </button>
                    ) : (
                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          const reason = new FormData(event.currentTarget).get('reason')
                          if (
                            reason === 'completed' ||
                            reason === 'not_planned' ||
                            reason === 'duplicate'
                          ) {
                            change.mutate({
                              action: 'close',
                              id: issue.id,
                              expectedVersion: issue.version,
                              reason,
                            })
                          }
                        }}
                      >
                        <label>
                          結案理由
                          <select name="reason">
                            {Object.entries(labels).map(([key, label]) => (
                              <option key={key} value={key}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button type="submit" disabled={change.isPending}>
                          關閉 Issue
                        </button>
                      </form>
                    )}
                    {change.isError && <p role="alert">{failureText(change.error)}</p>}
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
