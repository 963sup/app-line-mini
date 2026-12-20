import { useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation } from '@tanstack/react-query'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { run as extract } from '../../../../../contexts/operations/adapters/inbound/functions/resource/information/file/extract-work-items.functions'
import type {
  ContentBlock,
  VersionScope,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

import { maxExtractionSources } from '../../../../../contexts/operations/contracts/resource-client.api.ts'
import type { ExtractionSource } from '../../../../../contexts/operations/contracts/resource-client.api.ts'

const errors = {
  invalid: m.extraction_pdf,
  unauthenticated: m.failure_unauthenticated,
  forbidden: m.failure_forbidden,
  'not-found': m.file_unavailable,
  storage: m.extraction_storage,
  'storage-denied': m.extraction_denied,
  'metadata-unavailable': m.extraction_metadata,
  'incomplete-file': m.extraction_incomplete,
  timeout: m.extraction_timeout,
  'provider-auth': m.extraction_auth,
  'rate-limit': m.extraction_rate,
  'pdf-rejected': m.extraction_rejected,
  'provider-unavailable': m.extraction_provider,
  'invalid-output': m.extraction_output,
  'too-many-items': m.extraction_limit,
  'access-unavailable': m.extraction_access,
}
class ExtractionError extends Error {
  constructor(
    readonly status: keyof typeof errors,
    readonly source?: SelectedFile,
  ) {
    super(status)
  }
}
type Item = { id: string; name: string; unit: string; quantity: string }
type Preview = { base: string | null; groups: Array<{ source: SelectedFile; items: Array<Item> }> }

type SelectedFile = ExtractionSource & { title: string; version: number }
export type ExtractionTarget = {
  head: string | null
  branch: string
  busy: boolean
  save: (base: string | null, id: string, rows: Array<ContentBlock>) => void
}
export type Picker = {
  selected: Array<SelectedFile>
  locked: boolean
  toggle: (file: SelectedFile) => void
}
function formatSelectedFileLabel(file: SelectedFile) {
  return file.title + ' · ' + m.version() + ' ' + file.version
}

/** Pin the exact version checked by the user, even when the list refreshes. */
export function FileExtraction({
  scope,
  head,
  branch,
  busy,
  save,
  children,
}: ExtractionTarget & {
  scope: VersionScope
  children: (picker: Picker) => ReactNode
}) {
  const [selected, setSelected] = useState<Array<SelectedFile>>([])
  const [preview, setPreview] = useState<Preview>()
  const sources = selected.map(({ fileId, revisionId }) => ({ fileId, revisionId }))
  const recognition = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: async (base: string | null) => {
      const result = await extract({ data: { ...scope, sources } })
      if (result.status !== 'ok') {
        const source = result.sourceIndex === undefined ? undefined : selected[result.sourceIndex]
        throw new ExtractionError(result.status, source)
      }
      if (result.groups.length !== selected.length) throw new ExtractionError('invalid-output')
      return {
        base,
        groups: result.groups.map((group, index) => {
          const source = selected.at(index)
          if (
            !source ||
            source.fileId !== group.source.fileId ||
            source.revisionId !== group.source.revisionId
          )
            throw new ExtractionError('invalid-output')
          return {
            source,
            items: group.items.map((item) => ({ ...item, id: crypto.randomUUID() })),
          }
        }),
      }
    },
    onSuccess: setPreview,
  })
  const locked = busy || recognition.isPending
  function change(next: Array<SelectedFile>) {
    if (locked || next.length > maxExtractionSources) return
    setPreview(undefined)
    recognition.reset()
    setSelected(next)
  }
  function toggle(file: SelectedFile) {
    const remaining = selected.filter(
      (s) => s.revisionId !== file.revisionId || s.fileId !== file.fileId,
    )
    change(remaining.length === selected.length ? [...selected, file] : remaining)
  }
  const stale = preview && head !== preview.base
  const items = preview?.groups.flatMap((g) => g.items) ?? []
  function changeItem(id: string, patch?: Partial<Item>) {
    setPreview(
      (prev) =>
        prev && {
          ...prev,
          groups: prev.groups.map((g) => ({
            ...g,
            items: patch
              ? g.items.map((item) => (item.id === id ? { ...item, ...patch } : item))
              : g.items.filter((item) => item.id !== id),
          })),
        },
    )
  }
  function commit() {
    if (!preview || stale || locked || !items.length) return
    const rows: Array<ContentBlock> = []
    for (const { source, items: inputItems } of preview.groups) {
      if (!inputItems.length) continue
      rows.push({
        id: crypto.randomUUID(),
        value: {
          kind: 'file',
          repositoryId: scope.repositoryId,
          id: source.fileId,
          revisionId: source.revisionId,
        },
      })
      for (const item of inputItems)
        rows.push({
          id: item.id,
          value: [
            item.name.trim(),
            item.unit.trim() && m.extraction_unit() + ' ' + item.unit.trim(),
            item.quantity.trim() && m.extraction_quantity() + ' ' + item.quantity.trim(),
          ]
            .filter(Boolean)
            .join(' · '),
        })
    }
    save(preview.base, 'items-' + crypto.randomUUID(), rows)
  }
  return (
    <section className="grid min-w-0 gap-4">
      {!preview && (
        <>
          <p className="text-sm text-muted-foreground">{m.extraction_hint()}</p>
          {children({ selected, locked, toggle })}
        </>
      )}
      {preview ? (
        <Button
          className="w-fit"
          variant="outline"
          disabled={locked}
          onClick={() => change(selected)}
        >
          {m.extraction_reselect()}
        </Button>
      ) : (
        selected.length > 0 && (
          <div className="sticky bottom-0 z-10 grid gap-2 border-t bg-background py-3">
            <ul className="text-sm break-words">
              {selected.map((file) => (
                <li className="truncate" key={file.revisionId}>
                  {formatSelectedFileLabel(file)}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={locked} onClick={() => recognition.mutate(head)}>
                {recognition.isPending ? m.extraction_busy() : m.extraction_extract()} ·{' '}
                {selected.length}/{maxExtractionSources}
              </Button>
              <Button variant="outline" disabled={locked} onClick={() => change([])}>
                {m.extraction_clear()}
              </Button>
            </div>
          </div>
        )
      )}
      {recognition.isError && (
        <p role="alert">
          {recognition.error instanceof ExtractionError ? (
            <>
              {recognition.error.source && (
                <strong>{formatSelectedFileLabel(recognition.error.source)} · </strong>
              )}
              <span>{errors[recognition.error.status]()}</span>
            </>
          ) : (
            m.extraction_failed()
          )}
        </p>
      )}
      {preview &&
        (items.length ? (
          <>
            <h3 className="font-semibold">
              {m.extraction_preview()} · {items.length}
            </h3>
            {preview.groups.map(({ source, items: itemItems }) => (
              <fieldset
                disabled={locked}
                key={source.fileId + source.revisionId}
                className="grid min-w-0 gap-3"
              >
                <legend className="mb-2 break-all text-sm text-muted-foreground">
                  {formatSelectedFileLabel(source)}
                </legend>
                {!itemItems.length && <p>{m.extraction_empty()}</p>}
                {itemItems.map((item) => (
                  <div
                    key={item.id}
                    className="grid min-w-0 grid-cols-[1fr_1fr_auto] items-end gap-2 sm:grid-cols-[3fr_1fr_1fr_auto]"
                  >
                    {(['name', 'unit', 'quantity'] as const).map((field) => (
                      <label
                        key={field}
                        className={
                          'min-w-0 text-xs ' +
                          (field === 'name' ? 'col-span-full sm:col-span-1' : '')
                        }
                      >
                        {{
                          name: m.extraction_name,
                          unit: m.extraction_unit,
                          quantity: m.extraction_quantity,
                        }[field]()}
                        <Input
                          maxLength={512}
                          value={item[field]}
                          onChange={(e) => changeItem(item.id, { [field]: e.target.value })}
                        />
                      </label>
                    ))}
                    <Button variant="ghost" onClick={() => changeItem(item.id)}>
                      {m.delete()}
                    </Button>
                  </div>
                ))}
              </fieldset>
            ))}
            {stale && <p role="alert">{m.extraction_stale()}</p>}
            <Button
              className="w-fit max-w-full"
              disabled={locked || stale || items.some((item) => !item.name.trim())}
              onClick={commit}
            >
              {m.extraction_save()} · <span className="truncate">{branch}</span>
            </Button>
          </>
        ) : (
          <p role="status">{m.extraction_empty()}</p>
        ))}
    </section>
  )
}
