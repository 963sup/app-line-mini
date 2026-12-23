import { useEffect, useRef, useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import type {
  ContentBlock,
  VersionScope,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import { useRepository } from '../repository-use-repository.model'
import type { BlockSlots } from './repository-block-editor.view'

/** One batch intent per actor, repository, commit and position. No implied work from other rows. */
export function BlockIssueBatch({
  rows,
  scope,
  branch,
  commitId,
  documentId,
  slots,
  documentLabels,
}: {
  rows: Array<ContentBlock>
  scope: VersionScope
  branch: string
  commitId: string
  documentId: string
  slots: BlockSlots
  documentLabels?: Array<string>
}) {
  const repository = useRepository()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [progress, setProgress] = useState<{ count: number; total: number }>()
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const choices = rows.flatMap((row) => {
    const title = typeof row.value === 'string' ? row.value.trim() : ''
    if (!title || title.length > 512 || slots.origins?.has(documentId + ':' + row.id)) return []
    if (
      slots.filterId &&
      !documentLabels?.includes(slots.filterId) &&
      !row.labelIds?.includes(slots.filterId)
    )
      return []
    const sourceBlock = { branch, commitId, documentId, blockId: row.id }
    return [
      {
        action: 'create' as const,
        title,
        sourceBlock,
        isCopy: !!row.copyOrigin,
        requestId: JSON.stringify(['blocks', branch, commitId, documentId, row.id]),
        labels: slots.labels
          ?.filter((label) => row.labelIds?.includes(label.id))
          .map((label) => label.name),
      },
    ]
  })
  const copies = choices.filter((choice) => choice.isCopy)
  const pending = choices.filter((choice) => selected.has(choice.sourceBlock.blockId))
  const batch = repository.useCommand('issue.create', {
    mutationFn: (input: typeof pending) =>
      repository.execute(repository.commands.createBlockIssues, scope, {
        rows: input,
        active: () => mounted.current,
        confirmed: (count) => setProgress({ count, total: input.length }),
      }),
    onSuccess: () => setSelected(new Set()),
  })
  if (!choices.length && !progress) return null
  return (
    <details
      className="mx-4 my-2 rounded-md bg-muted/50 px-3 py-2 text-sm font-medium"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer">{m.block_batch()}</summary>
      {open && (
        <div className="grid gap-2 py-2">
          <p>{m.block_batch_hint()}</p>
          {copies.length > 1 && (
            <label className="flex items-center gap-2">
              <Checkbox
                disabled={batch.isPending}
                checked={copies.every(({ sourceBlock }) => selected.has(sourceBlock.blockId))}
                onCheckedChange={(checked) => {
                  const next = new Set(selected)
                  for (const { sourceBlock } of copies) {
                    if (checked) next.add(sourceBlock.blockId)
                    else next.delete(sourceBlock.blockId)
                  }
                  setSelected(next)
                }}
              />
              {m.block_batch_copies()} ({copies.length})
            </label>
          )}
          <div className="grid max-h-64 gap-2 overflow-y-auto">
            {choices.map(({ title, sourceBlock, labels }) => (
              <label className="flex items-center gap-2 break-all" key={sourceBlock.blockId}>
                <Checkbox
                  disabled={batch.isPending}
                  checked={selected.has(sourceBlock.blockId)}
                  onCheckedChange={(checked) => {
                    const next = new Set(selected)
                    if (checked) next.add(sourceBlock.blockId)
                    else next.delete(sourceBlock.blockId)
                    setSelected(next)
                  }}
                />
                {title} {labels?.join(' · ')}
              </label>
            ))}
          </div>
          <Button
            type="button"
            size="sm"
            disabled={!pending.length || batch.isPending}
            onClick={() => {
              setProgress({ count: 0, total: pending.length })
              batch.mutate(pending)
            }}
          >
            {m.block_batch_confirm()} ({pending.length})
          </Button>
          {progress && (
            <p role="status">
              {m.block_batch_confirmed()} {progress.count} / {progress.total}
            </p>
          )}
          {batch.isError && (
            <p role="alert">
              {batch.error instanceof Response &&
              batch.error.status >= 400 &&
              batch.error.status < 500
                ? m.block_batch_rejected()
                : m.action_unconfirmed_retry()}
            </p>
          )}
        </div>
      )}
    </details>
  )
}
