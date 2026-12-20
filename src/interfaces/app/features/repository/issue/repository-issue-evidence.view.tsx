import { useRepository } from '../repository-use-repository.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../../shadcn/components/ui/button'
import type {
  Issue,
  IssueEvidence,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { run } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/issue/manage-issue-evidence.functions'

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
  const { sources, useCommand } = useRepository()
  const change = useCommand('issue.evidence', {
    mutationFn: async (command: {
      action: 'link' | 'unlink'
      fileId: string
      revisionId: string
    }) => {
      const result = await run({ data: { ...command, subject, repositoryId, issueId: issue.id } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () =>
      refreshFamilies(cache, [
        sources.issueView(subject, ownerId, repositoryId),
        sources.issueView(subject, ownerId, repositoryId, issue.number),
      ]),
  })
  return (
    <section aria-label={m.issue_evidence()}>
      <h3>{m.evidence_reference()}</h3>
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
                  {m.remove_reference()}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{m.no_evidence_references()}</p>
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
            {m.referenced_version()}
          </Button>
        </form>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
