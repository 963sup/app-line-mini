import { failureText } from '@/app/feedback/failure-text'
import { useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import type { ReadContracts } from '@/contexts/contract/contracts/client.ts'
import {
  changeContractItemIssueTrace,
  contractKeys,
  type ContractItemTraceScope,
} from '@/app/features/contract'
import { applyIssueTemplateToContractItem } from '@/app/workflows/contract-trace'

import { IssueTemplatePicker } from '@/app/features/repository'

export function ContractItemTraces({
  subject,
  ownerId,
  repositoryId,
  contractId,
  itemId,
  traces,
  canEdit,
  renderIssue,
}: ContractItemTraceScope & {
  ownerId: string
  traces: Awaited<ReturnType<ReadContracts['traces']>>
  canEdit: boolean
  renderIssue: (number: number, title: string) => ReactNode
}) {
  const [showTemplates, setShowTemplates] = useState(false)
  const cache = useQueryClient()
  const [number, setNumber] = useState('')
  const scope = { subject, repositoryId, contractId, itemId }
  const change = useMutation({
    mutationFn: (command: { action: 'link' | 'unlink'; issueNumber: string }) =>
      changeContractItemIssueTrace(scope, command),
    onSuccess: async () => {
      setNumber('')
      await cache.invalidateQueries({
        queryKey: contractKeys.detail(subject, repositoryId, contractId),
      })
    },
  })
  return (
    <div role="region" aria-label="履約工作" className="grid gap-2 border-t pt-3">
      <h4 className="font-medium">履約工作</h4>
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
        <p className="text-sm text-muted-foreground">尚無關聯工作。</p>
      )}
      {canEdit && (
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            change.mutate({ action: 'link', issueNumber: number })
          }}
        >
          <label className="grid max-w-full gap-1 text-sm">
            同庫 Issue 編號
            <Input
              required
              className="w-36 max-w-full"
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
      {canEdit && (
        <Button
          variant="outline"
          className="justify-self-start"
          aria-expanded={showTemplates}
          onClick={() => setShowTemplates((value) => !value)}
        >
          套用工序模板
        </Button>
      )}
      {canEdit && showTemplates && (
        <IssueTemplatePicker
          subject={subject}
          apply={(template) =>
            applyIssueTemplateToContractItem(cache, { ...scope, ownerId }, template)
          }
        />
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
    </div>
  )
}
