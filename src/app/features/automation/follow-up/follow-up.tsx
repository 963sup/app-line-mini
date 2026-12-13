import * as m from '@/app/i18n/generated/messages.js'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/automation/contracts/operations/follow-up/follow-up.contract.ts'
import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { failureText } from '@/app/feedback/failure-text'

type Command = v.InferInput<typeof contract.input>
type Repository = { id: string; name: string; archived?: boolean; summaryOnly?: boolean }
type Issue = { id: string; number: number; title: string; closeReason: string | null }

async function operate(command: Command) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
  })
  const result = v.parse(contract.output, await response.json())
  if (result.status !== 'ok') throw result
  return result.run
}

/** A follow-up is a named Automation intent, not a generic command form. */
export function FollowUpOperations({
  subject,
  ownerId,
  sourceRepositoryId,
  repositories,
  issues,
  onCreated,
}: {
  subject: string
  ownerId: string
  sourceRepositoryId: string
  repositories: readonly Repository[]
  issues: readonly Issue[]
  onCreated: (repositoryId: string) => Promise<void>
}) {
  const [id, setId] = useState<string>(() => crypto.randomUUID())
  const [sourceIssueId, setSourceIssueId] = useState('')
  const [destinationRepositoryId, setDestinationRepositoryId] = useState('')
  const [title, setTitle] = useState('')
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof operate>>>()
  const cache = useQueryClient()
  const operation = useMutation({
    mutationFn: (command: Command) => operate(command),
    onSuccess: async (result, command) => {
      setReceipt(result)
      if (command.action === 'run') {
        await onCreated(command.destinationRepositoryId)
        const confirmed = await operate({
          action: 'read',
          ownerId,
          id: command.id,
          sourceRepositoryId,
          sourceIssueId: command.sourceIssueId,
          destinationRepositoryId: command.destinationRepositoryId,
        })
        setReceipt(confirmed)
        await cache.invalidateQueries({ queryKey: ['automation.followUp', subject, ownerId] })
      }
    },
  })
  const target = {
    ownerId,
    id: id.trim(),
    sourceRepositoryId,
    sourceIssueId,
    destinationRepositoryId,
  }
  const source = issues.find((issue) => issue.id === sourceIssueId)
  const destinations = repositories.filter(
    (repo) => repo.id !== sourceRepositoryId && !repo.summaryOnly,
  )
  const destination = destinations.find((repo) => repo.id === destinationRepositoryId)
  const ready = !!(target.id && source && destination)
  const reset = () => {
    setReceipt(undefined)
    operation.reset()
  }
  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (ready && !operation.isPending) operation.mutate({ ...target, action: 'run', title })
      }}
    >
      <label>
        {m.source_issue()}
        <NativeSelect
          value={sourceIssueId}
          onChange={(event) => {
            reset()
            setSourceIssueId(event.target.value)
          }}
          required
        >
          <NativeSelectOption value="">{m.select_source_issue()}</NativeSelectOption>
          {issues.map((issue) => (
            <NativeSelectOption key={issue.id} value={issue.id}>
              #{issue.number} {issue.title}
              {issue.closeReason === null ? m.not_closed_parenthetical() : ''}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <label>
        {m.destination_repository()}
        <NativeSelect
          value={destinationRepositoryId}
          onChange={(event) => {
            reset()
            setDestinationRepositoryId(event.target.value)
          }}
          required
        >
          <NativeSelectOption value="">{m.select_destination_repository()}</NativeSelectOption>
          {destinations.map((repo) => (
            <NativeSelectOption key={repo.id} value={repo.id}>
              {repo.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <label>
        {m.operation_receipt_id()}
        <Input
          value={id}
          onChange={(event) => {
            reset()
            setId(event.target.value)
          }}
          required
        />
      </label>
      <Button
        type="button"
        variant="outline"
        disabled={operation.isPending}
        onClick={() => {
          reset()
          setId(crypto.randomUUID())
        }}
      >
        {m.new_receipt_id()}
      </Button>
      <label>
        {m.follow_up_issue_title()}
        <Input
          value={title}
          onChange={(event) => {
            reset()
            setTitle(event.target.value)
          }}
          required
          maxLength={512}
        />
      </label>
      <Button
        type="submit"
        disabled={
          !ready ||
          !title.trim() ||
          source?.closeReason === null ||
          destination?.archived ||
          operation.isPending
        }
      >
        {m.create_follow_up_work()}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={!ready || operation.isPending}
        onClick={() => operation.mutate({ ...target, action: 'read' })}
      >
        {m.view_receipt()}
      </Button>
      {operation.isError && <p role="alert">{failureText(operation.error)}</p>}
      {receipt && (
        <dl className="grid gap-1 break-all">
          <dt>{m.submitted_receipt()}</dt>
          <dd>{receipt.id}</dd>
          <dt>{m.destination_issue_id()}</dt>
          <dd>{receipt.destinationIssueId}</dd>
        </dl>
      )}
    </form>
  )
}
