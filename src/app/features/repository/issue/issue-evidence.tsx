import { useRepository } from '../use-repository'
import { refreshFamilies } from '../sync'
import * as m from '@/app/i18n/generated/messages.js'
import { failureText } from '@/app/feedback/failure-text'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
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
  const change = useRepository().useCommand('issue.evidence', {
    mutationFn: async (command: {
      action: 'link' | 'unlink'
      fileId: string
      revisionId: string
    }) => {
      const result = await run({ data: { ...command, subject, repositoryId, issueId: issue.id } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () =>
      refreshFamilies(
        cache,
        [null, issue.number].map((number) => [
          ...repositoryKeys.issues(subject, ownerId, repositoryId),
          number,
        ]),
      ),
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
