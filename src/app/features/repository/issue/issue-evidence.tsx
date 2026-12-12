import { failureText } from '@/app/feedback/failure-text'
import type { ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import type { Issue, IssueEvidence } from '../../../../contexts/repository/contracts/client'
import { run } from '../../../../routes/functions/repository/issue/manage-issue-evidence.functions'
import { repositoryKeys } from '../query-keys'

export function IssueEvidenceReferences({
  issue,
  subject,
  ownerId,
  canManage,
  renderEvidence,
  evidencePicker,
}: {
  issue: Issue
  subject: string
  ownerId: string
  canManage: boolean
  evidencePicker?: ReactNode
  renderEvidence: (e: IssueEvidence) => ReactNode
}) {
  const repositoryId = issue.repositoryId
  const cache = useQueryClient()
  const change = useMutation({
    mutationFn: async (command: {
      action: 'link' | 'unlink'
      fileId: string
      revisionId: string
    }) => {
      const result = await run({ data: { ...command, subject, repositoryId, issueId: issue.id } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: repositoryKeys.issues(subject, ownerId, repositoryId) }),
  })
  return (
    <section aria-label="Issue 證據">
      <h3>證據引用</h3>
      {issue.evidence?.length ? (
        <ul>
          {issue.evidence.map((ref) => (
            <li key={ref.revisionId}>
              {renderEvidence(ref)}{' '}
              {canManage && evidencePicker && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({
                      action: 'unlink',
                      fileId: ref.fileId,
                      revisionId: ref.revisionId,
                    })
                  }
                >
                  解除引用
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>尚無證據引用。</p>
      )}
      {canManage && evidencePicker && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const fields = new FormData(e.currentTarget)
            const doc = fields.get('fileId')
            const rev = fields.get('revisionId')
            if (typeof doc === 'string' && typeof rev === 'string')
              change.mutate({ action: 'link', fileId: doc, revisionId: rev })
          }}
        >
          {evidencePicker}
          <Button size="sm" variant="default" type="submit" disabled={change.isPending}>
            引用版本
          </Button>
        </form>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
