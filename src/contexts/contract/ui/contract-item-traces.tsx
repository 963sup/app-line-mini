import { failureText } from '../../../integrations/http/failure-text'
import { useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import { run } from '../adapters/in/manage-issue-traces.functions'
import type { ReadContracts } from '../application/ports/out/read-contracts'
import { contractKeys } from './query-keys'

import { IssueTemplatePicker, writeIssue } from '../../repository/ui'

export function ContractItemTraces({
  subject,
  repositoryId,
  contractId,
  itemId,
  traces,
  canEdit,
  renderIssue,
}: {
  subject: string
  repositoryId: string
  contractId: string
  itemId: string
  traces: Awaited<ReturnType<ReadContracts['traces']>>
  canEdit: boolean
  renderIssue: (number: number, title: string) => ReactNode
}) {
  const [showTemplates, setShowTemplates] = useState(false)
  const cache = useQueryClient()
  const [number, setNumber] = useState('')
  const change = useMutation({
    mutationFn: async (command: { action: 'link' | 'unlink'; issueNumber: string }) => {
      const result = await run({ data: { subject, repositoryId, contractId, itemId, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setNumber('')
      await cache.invalidateQueries({
        queryKey: contractKeys.detail(subject, repositoryId, contractId),
      })
    },
  })
  return (
    <section aria-label="履約工作" className="grid gap-2">
      <h4>履約工作</h4>
      {traces.length ? (
        <ul>
          {traces.map((t) => (
            <li key={t.issueId}>
              {renderIssue(t.issueNumber, t.title)}{' '}
              {canEdit && (
                <Button
                  disabled={change.isPending}
                  onClick={() =>
                    change.mutate({ action: 'unlink', issueNumber: String(t.issueNumber) })
                  }
                >
                  解除追溯
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>尚無關聯工作。</p>
      )}
      {canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            change.mutate({ action: 'link', issueNumber: number })
          }}
        >
          <label>
            同庫 Issue 編號
            <Input
              required
              type="number"
              min={1}
              value={number}
              onChange={(e) => setNumber(e.target.value)}
            />
          </label>
          <Button disabled={change.isPending || !number} type="submit">
            連結工作
          </Button>
        </form>
      )}
      {canEdit && <Button onClick={() => setShowTemplates(value => !value)}>套用 Issue 模板</Button>}
      {canEdit && showTemplates && <IssueTemplatePicker subject={subject} apply={async template => {
        try {
          for (const [index, title] of template.titles.entries()) {
            const requestId = [contractId, itemId, template.id, index].join(':')
            const { issue } = await writeIssue(subject, repositoryId, { action: 'create', title, requestId })
            const result = await run({ data: { subject, repositoryId, contractId, itemId,
              action: 'link', issueNumber: String(issue.number) } })
            if (result.status !== 'ok') throw result
          }
        } finally {
          await Promise.all([
            cache.invalidateQueries({ queryKey: contractKeys.detail(subject, repositoryId, contractId) }),
            cache.invalidateQueries({ queryKey: ['repository.issues', subject] }),
          ])
        }
      }} />}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </section>
  )
}
