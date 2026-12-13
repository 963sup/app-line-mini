import * as m from '@/app/i18n/generated/messages.js'
import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as v from 'valibot'
import { contract } from '../../../../contexts/knowledge/contracts/operations/knowledge-entry/knowledge-entry.contract.ts'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { failureText } from '@/app/feedback/failure-text'

type Command = v.InferInput<typeof contract.input>
type Scope = { subject: string; ownerId: string; repositoryId: string }

async function operate(command: Command, signal?: AbortSignal) {
  const response = await fetch(contract.http.path, {
    method: contract.http.method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(v.parse(contract.input, command)),
    signal,
  })
  const result = v.parse(contract.output, await response.json())
  if (result.status !== 'ok') throw result
  return result
}

/** Knowledge owns its form and versioned commands; evidence is provided by the Content feature. */
/** Uses neutral panels to distinguish editable drafts from read results. */
export function KnowledgeEntries({
  scope,
  canManage,
  evidencePicker,
}: {
  scope: Scope
  canManage: boolean
  evidencePicker: ReactNode
}) {
  const { subject, ownerId, repositoryId } = scope
  const target = { ownerId, repositoryId }
  const cache = useQueryClient()
  const [entryId, setEntryId] = useState('')
  const [lookup, setLookup] = useState('')
  const [draftId, setDraftId] = useState(() => crypto.randomUUID())
  const prefix = ['knowledge.entries', subject, ownerId, repositoryId] as const
  const read = useQuery({
    queryKey: [...prefix, entryId],
    enabled: !!entryId,
    retry: false,
    queryFn: ({ signal }) => operate({ ...target, id: entryId, action: 'read' }, signal),
  })
  const change = useMutation({
    mutationFn: (command: Exclude<Command, { action: 'read' }>) => operate(command),
    onSuccess: async (_, command) => {
      setEntryId(command.id)
      setLookup(command.id)
      if (command.action === 'draft') setDraftId(crypto.randomUUID())
      await cache.invalidateQueries({ queryKey: prefix })
    },
    onError: () => cache.invalidateQueries({ queryKey: prefix }),
  })
  const record = read.isError ? undefined : read.data?.record
  return (
    <div className="grid min-w-0 gap-4">
      {canManage && (
        <form
          className="grid gap-2 ui-panel"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            change.mutate({
              ...target,
              id: draftId,
              action: 'draft',
              title: String(data.get('title') ?? ''),
              claim: String(data.get('claim') ?? ''),
              evidence: {
                fileId: String(data.get('fileId') ?? ''),
                revisionId: String(data.get('revisionId') ?? ''),
              },
            })
          }}
        >
          <h4>{m.create_knowledge_draft()}</h4>
          <p className="break-all text-xs">
            {m.draft_identifier()}
            {draftId}
          </p>
          <label>
            {m.title()}
            <Input name="title" required maxLength={512} />
          </label>
          <label>
            {m.knowledge_content()}
            <Textarea name="claim" required maxLength={4096} />
          </label>
          {evidencePicker}
          <Button type="submit" disabled={change.isPending}>
            {m.create_draft()}
          </Button>
        </form>
      )}
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const id = lookup.trim()
          if (id === entryId) void read.refetch()
          else setEntryId(id)
        }}
      >
        <label>
          {m.knowledge_entry_id()}
          <Input required value={lookup} onChange={(event) => setLookup(event.target.value)} />
        </label>
        <Button type="submit" variant="outline" disabled={!lookup.trim() || read.isFetching}>
          {m.view_entry()}
        </Button>
      </form>
      {read.isFetching && <p role="status">{m.loading_knowledge_entry()}</p>}
      {read.isError && <p role="alert">{failureText(read.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {change.isSuccess && (
        <p role="status">
          {change.variables.action === 'withdraw'
            ? m.withdraw_success_source_unavailable()
            : m.operation_success_reread_requested()}
        </p>
      )}
      {record && (
        <article className="grid gap-2 ui-panel">
          <h4>{record.title}</h4>
          <p className="whitespace-pre-wrap">{record.claim}</p>
          <p>
            {m.status_label()}
            {record.state}
            {m.version_suffix({ version: record.version })}
          </p>
          <p className="break-all text-xs">
            {m.evidence_label()}
            {record.evidence.fileId} / {record.evidence.revisionId}
          </p>
          {canManage && record.state === 'draft' && (
            <Button
              disabled={change.isPending || read.isFetching}
              onClick={() =>
                change.mutate({
                  ...target,
                  id: record.id,
                  version: record.version,
                  action: 'verify',
                })
              }
            >
              {m.verify()}
            </Button>
          )}
          {canManage && record.state === 'verified' && (
            <Button
              disabled={change.isPending || read.isFetching}
              onClick={() =>
                change.mutate({
                  ...target,
                  id: record.id,
                  version: record.version,
                  action: 'publish',
                })
              }
            >
              {m.publish()}
            </Button>
          )}
          {canManage && record.state === 'published' && (
            <Button
              variant="outline"
              disabled={change.isPending || read.isFetching}
              onClick={() =>
                change.mutate({
                  ...target,
                  id: record.id,
                  version: record.version,
                  action: 'withdraw',
                })
              }
            >
              {m.withdraw()}
            </Button>
          )}
        </article>
      )}
    </div>
  )
}
