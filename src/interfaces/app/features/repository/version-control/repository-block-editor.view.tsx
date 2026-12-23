import { IssueCreateForm } from '../issue/repository-issue-create-form.view'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { insertMention, mentionAt } from './repository-block-mention.model.ts'
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleDot,
  CircleSlash,
  GripVertical,
  Plus,
  X,
} from 'lucide-react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import {
  draftLabelCopies,
  readBlockDocument,
  referenceKey,
  validReference,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import type {
  BlockReference,
  ContentBlock,
  Issue,
  Label,
  VersionScope,
  VersionView,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'

/** Routing and selection stay with the page. Block content never embeds resolved records. */
export type BlockSlots = {
  labels?: Array<Label>
  filterId?: string
  issuesByNumber?: ReadonlyMap<number, Issue>
  origins?: Map<string, Array<Issue>>
  targets: ReadonlyArray<{ fileId: string; id: string; title: string; version: number }>
  renderReference: (value: BlockReference, branch?: string, caption?: ReactNode) => ReactNode
  renderAnchor: (hash: string, branch: string, label?: string) => ReactNode
  pickFile: (choose: (fileId: string, revisionId: string) => void) => ReactNode
}

/** Index only the selected, authorized snapshot. Never follow a link recursively. */
export function indexSnapshot(
  snapshot: VersionView['commits'][number]['snapshot'],
  repositoryId: string,
) {
  const documentLabels = new Map<string, Array<string>>()
  const documents = new Map<string, Array<ContentBlock>>()
  const positions = new Map<string, string>()
  const incoming = new Map<string, Array<{ hash: string; label: string }>>()
  for (const entry of snapshot) {
    if (entry.kind !== 'data') continue
    const document = entry.format === 'blocks' ? readBlockDocument(entry.content) : undefined
    const rows = document?.rows
    if (document) documentLabels.set(entry.resourceId, document.labelIds)
    documents.set(entry.resourceId, rows ?? [])
    rows?.forEach(({ id, value, issues }, i) => {
      const label = entry.resourceId + ' · ' + (i + 1)
      const hash = 'block.' + entry.resourceId + '.' + id
      positions.set(entry.resourceId + ':' + id, label)
      for (const target of typeof value === 'string' ? (issues ?? []) : [value]) {
        const key = referenceKey(target)
        const sources = incoming.get(key) ?? []
        sources.push({ hash, label })
        incoming.set(key, sources)
      }
    })
  }
  return { documentLabels, documents, positions, incoming, repositoryId }
}

export type BlockIndex = ReturnType<typeof indexSnapshot>
type Links = { index: BlockIndex; slots: BlockSlots; branch: string }
export function Backlinks({
  index,
  slots,
  branch,
  kind,
  id,
}: Links & { kind: 'document' | 'block'; id: string }) {
  const sources = index.incoming.get(referenceKey({ kind, id, repositoryId: index.repositoryId }))
  return <Sources slots={slots} branch={branch} sources={sources} />
}

// Some input methods report the confirmation key as 229 after compositionend.
function isComposing(event: KeyboardEvent) {
  return event.isComposing || event.keyCode === 229
}

function Sources({
  slots,
  branch,
  sources,
}: Pick<Links, 'slots' | 'branch'> & { sources?: Array<{ hash: string; label: string }> }) {
  const [open, setOpen] = useState(false)
  if (!sources) return null
  return (
    <details
      onToggle={(event) => setOpen(event.currentTarget.open)}
      className="px-4 py-1 text-xs text-muted-foreground"
    >
      <summary className="cursor-pointer">
        {m.block_backlinks()} ({sources.length})
      </summary>
      <ul>
        {open &&
          sources.map(({ hash, label }) => (
            <li key={hash}>{slots.renderAnchor(hash, branch, label)}</li>
          ))}
      </ul>
    </details>
  )
}

function reference(value: BlockReference, index: BlockIndex, slots: BlockSlots, branch?: string) {
  if (
    value.repositoryId === index.repositoryId &&
    ((value.kind === 'document' && !index.documents.has(value.id)) ||
      (value.kind === 'block' && !index.positions.has(value.id)))
  )
    return (
      <span className="text-muted-foreground">
        {m.block_missing()} · {value.id}
      </span>
    )
  const caption =
    value.repositoryId !== index.repositoryId
      ? undefined
      : value.kind === 'document'
        ? m.block_doc() + ' · ' + value.id
        : value.kind === 'block'
          ? index.positions.get(value.id)
          : undefined
  return slots.renderReference(value, branch, caption)
}

function IssueCaption({ issue }: { issue: Issue }) {
  const reason = issue.closeReason
  const Icon = !reason ? CircleDot : reason === 'completed' ? CircleCheck : CircleSlash
  const status = !reason
    ? m.open()
    : reason === 'completed'
      ? m.issue_completed()
      : reason === 'duplicate'
        ? m.duplicate()
        : m.issue_not_planned()
  return (
    <span className="flex min-h-11 min-w-0 items-center gap-2 py-2">
      <Icon
        aria-hidden="true"
        className={
          !reason
            ? 'size-4 shrink-0 text-green-700 dark:text-green-400'
            : reason === 'completed'
              ? 'size-4 shrink-0 text-purple-600 dark:text-purple-400'
              : 'size-4 shrink-0 text-muted-foreground'
        }
      />
      <span className="sr-only">{status} </span>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">#{issue.number}</span>
      <span className="truncate font-medium hover:underline" title={issue.title}>
        {issue.title}
      </span>
    </span>
  )
}

/** The scope of an occurrence is its document on the selected branch. */
export function BlockList({
  scope,
  commitId,
  onEdit,
  index,
  blocks,
  resourceId,
  branch,
  slots,
}: {
  index: BlockIndex
  scope: VersionScope
  commitId: string
  onEdit?: (id: string) => void
  blocks: Array<ContentBlock>
  resourceId: string
  branch: string
  slots: BlockSlots
}) {
  if (!blocks.length) return <p className="p-3 text-sm">{m.block_empty()}</p>
  return (
    <ol className="grid min-w-0 divide-y border-t px-2">
      {blocks.map(({ id, value, issues, labelIds }) => {
        if (
          slots.filterId &&
          !index.documentLabels.get(resourceId)?.includes(slots.filterId) &&
          !labelIds?.includes(slots.filterId)
        )
          return null
        const links = new Map<string, BlockReference>()
        for (const issue of slots.origins?.get(resourceId + ':' + id) ?? []) {
          const ref = { kind: 'issue', repositoryId: scope.repositoryId, id: String(issue.number) }
          links.set(referenceKey(ref), ref)
        }
        for (const ref of issues ?? []) links.set(referenceKey(ref), ref)
        const orderedIssues = [...links.values()].sort((a, b) => Number(a.id) - Number(b.id))
        const hash = 'block.' + resourceId + '.' + id
        const mentions =
          typeof value === 'string' ? undefined : index.incoming.get(referenceKey(value))
        return (
          <li
            key={id}
            id={hash}
            className="flex min-w-0 scroll-mt-24 items-start gap-2 px-2 py-3 text-sm leading-relaxed hover:bg-muted/40 target:bg-accent"
          >
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 whitespace-pre-wrap wrap-anywhere">
              {typeof value === 'string' ? (
                onEdit ? (
                  <button
                    type="button"
                    className="min-h-7 min-w-0 basis-full cursor-text rounded-sm text-left font-medium whitespace-pre-wrap wrap-anywhere sm:flex-1 focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onEdit(id)}
                  >
                    {value || m.block_empty()}
                  </button>
                ) : (
                  value
                )
              ) : (
                <span className="inline-flex max-w-full break-all rounded-md bg-muted px-2 py-0.5">
                  {reference(value, index, slots, branch)}
                </span>
              )}
              <BlockLabels labels={slots.labels} ids={labelIds} />
              {orderedIssues.length > 0 && (
                <ul
                  aria-label={m.issues_nav()}
                  className="min-w-0 basis-full divide-y overflow-hidden rounded-lg border bg-card text-card-foreground"
                >
                  {orderedIssues.map((ref) => {
                    const key = referenceKey(ref)
                    const sources = index.incoming.get(key)
                    const issue =
                      ref.repositoryId === scope.repositoryId
                        ? slots.issuesByNumber?.get(Number(ref.id))
                        : undefined
                    return (
                      <li
                        key={key}
                        className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 px-3 hover:bg-muted/50 focus-within:bg-muted/50 [&>a]:min-w-0 [&>a]:flex-1 [&>a]:basis-40 [&>a]:rounded-sm [&>a]:focus-visible:ring-2"
                      >
                        {issue
                          ? slots.renderReference(ref, branch, <IssueCaption issue={issue} />)
                          : reference(ref, index, slots, branch)}
                        {sources && sources.length > 1 && (
                          <Sources slots={slots} branch={branch} sources={sources} />
                        )}
                      </li>
                    )
                  })}
                </ul>
              )}
              {onEdit && typeof value === 'string' && value.trim() && (
                <IssueCreateForm
                  key={JSON.stringify([branch, commitId, resourceId, id])}
                  {...scope}
                  renderHistory={(number) =>
                    slots.renderReference(
                      { kind: 'issue', repositoryId: scope.repositoryId, id: String(number) },
                      branch,
                    )
                  }
                  initialTitle={value.trim().slice(0, 512)}
                  sourceBlock={{ branch, commitId, documentId: resourceId, blockId: id }}
                />
              )}
              {mentions && mentions.length > 1 && (
                <Sources slots={slots} branch={branch} sources={mentions} />
              )}
              <Backlinks
                index={index}
                slots={slots}
                branch={branch}
                kind="block"
                id={resourceId + ':' + id}
              />
            </div>
            {slots.renderAnchor(hash, branch)}
          </li>
        )
      })}
    </ol>
  )
}

function createContentBlock(value: ContentBlock['value']): ContentBlock {
  return { id: crypto.randomUUID(), value }
}

/** Focus a draft text occurrence after the inserted row has rendered. */
function focusDraft(id: string) {
  requestAnimationFrame(() => {
    const field = document.getElementById('draft-' + id)
    if (field instanceof HTMLTextAreaElement) {
      field.focus()
      field.setSelectionRange(0, 0)
    }
  })
}

/** Edit ordered occurrences locally. One explicit submit makes one versioned document change. */
export function BlockEditor({
  focusId,
  index,
  branch,
  rows,
  repositoryId,
  slots,
  onChange,
}: {
  index: BlockIndex
  branch: string
  focusId?: string
  rows: Array<ContentBlock>
  repositoryId: string
  slots: BlockSlots
  onChange: (rows: Array<ContentBlock>) => void
}) {
  const [mention, setMention] = useState<{
    id: string
    range: NonNullable<ReturnType<typeof mentionAt>>
    active: number
  }>()
  function detect(id: string, input: HTMLTextAreaElement) {
    const range =
      input.selectionStart === input.selectionEnd
        ? mentionAt(input.value, input.selectionStart)
        : undefined
    setMention(range ? { id, range, active: 0 } : undefined)
  }
  const matches: Array<{ label: string; hint: string; ref: BlockReference }> = []
  if (mention) {
    const query = mention.range.query.toLowerCase()
    function suggest(label: string, hint: string, ref: BlockReference) {
      if (matches.length < 10 && label.toLowerCase().includes(query))
        matches.push({ label, hint, ref })
    }
    if (/^#?[1-9]\d*$/.test(query)) {
      const issue = { kind: 'issue', id: query.replace('#', ''), repositoryId }
      if (validReference(issue)) suggest('Issue #' + issue.id, 'Issue', issue)
    }
    for (const [id, entries] of index.documents) {
      const first = entries[0]?.value
      const excerpt = typeof first === 'string' ? first.trim().slice(0, 48) : ''
      suggest(excerpt ? id + ' · ' + excerpt : id, m.block_doc(), {
        kind: 'document',
        id,
        repositoryId,
      })
    }
    for (const file of slots.targets)
      suggest(file.title, m.version() + ' ' + file.version, {
        kind: 'file',
        id: file.fileId,
        revisionId: file.id,
        repositoryId,
      })
    for (const [doc, blocks] of index.documents) {
      for (const row of blocks) {
        if (matches.length >= 10) break
        const id = doc + ':' + row.id
        const label = index.positions.get(id)!
        const value = row.value
        suggest(
          typeof value === 'string'
            ? value.slice(0, 90) || m.block_empty()
            : value.kind === 'file'
              ? m.block_file()
              : value.kind + ' · ' + value.id,
          label,
          { kind: 'block', id, repositoryId },
        )
      }
    }
  }
  function choose(ref: BlockReference) {
    if (!mention) return
    const next = insertMention(rows, mention.id, mention.range, ref)
    const at = next.findIndex((row) => row.value === ref)
    if (at < 0) return
    const after = next.at(at + 1)
    const focus = after && typeof after.value === 'string' ? after : createContentBlock('')
    if (focus !== after) next.splice(at + 1, 0, focus)
    onChange(next)
    setMention(undefined)
    focusDraft(focus.id)
  }
  const [insert, setInsert] = useState<'issue' | 'file' | 'object'>()
  const [kind, setKind] = useState('document')
  const [repo, setRepo] = useState('')
  const [owner, setOwner] = useState('')
  const [revision, setRevision] = useState('')
  const [address, setAddress] = useState('')
  function update(id: string, patch: Partial<Pick<ContentBlock, 'value' | 'labelIds' | 'issues'>>) {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)))
  }
  function append(value: ContentBlock['value']) {
    onChange([...rows, createContentBlock(value)])
    setInsert(undefined)
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= rows.length) return
    const next = rows.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  const generic = insert === 'object'
  const destination = (generic && repo.trim()) || repositoryId
  const foreign = destination !== repositoryId
  const candidate: BlockReference = {
    kind: generic ? kind.trim() : (insert ?? ''),
    id: address.trim(),
    repositoryId: destination,
    ...(foreign ? { ownerId: owner.trim() } : {}),
    ...(generic && revision.trim() ? { revisionId: revision.trim() } : {}),
  }
  const ref = candidate.kind !== 'contract' && validReference(candidate) ? candidate : undefined
  return (
    <div className="grid min-w-0 gap-3">
      <ol className="grid min-w-0 gap-2">
        {rows.map(({ id, value, issues }, i) => (
          <li
            key={id}
            className="group/row grid min-w-0 gap-1 rounded-md border border-transparent px-2 py-1 focus-within:border-border hover:border-border"
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes('application/x-block-id'))
                event.preventDefault()
            }}
            onDrop={(event) => {
              const source = event.dataTransfer.getData('application/x-block-id')
              if (source) {
                event.preventDefault()
                move(
                  rows.findIndex((row) => row.id === source),
                  i,
                )
              }
            }}
          >
            <div className="flex items-center gap-1 text-muted-foreground sm:opacity-50 sm:group-focus-within/row:opacity-100 sm:group-hover/row:opacity-100">
              <span
                draggable
                title={m.block_sort()}
                className="flex cursor-grab items-center gap-1 text-xs"
                onDragStart={(event) => event.dataTransfer.setData('application/x-block-id', id)}
              >
                <GripVertical className="size-4" />
                {i + 1}
              </span>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                className="ml-auto"
                aria-label={m.block_up()}
                disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={m.block_down()}
                disabled={i === rows.length - 1}
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                aria-label={m.block_remove()}
                onClick={() => onChange(rows.filter((row) => row.id !== id))}
              >
                <X />
              </Button>
            </div>
            {typeof value === 'string' ? (
              <div className="min-w-0">
                <Textarea
                  autoFocus={focusId === id}
                  className="min-h-12 resize-y border-0 bg-transparent text-base shadow-none focus-visible:ring-0"
                  placeholder={m.workspace_placeholder()}
                  aria-autocomplete="list"
                  aria-controls={mention?.id === id ? 'mentions-' + id : undefined}
                  aria-activedescendant={
                    mention?.id === id && matches[mention.active]
                      ? 'choice-' + id + '-' + mention.active
                      : undefined
                  }
                  onBlur={() => setMention(undefined)}
                  onClick={(e) => detect(id, e.currentTarget)}
                  onCompositionEnd={(e) => detect(id, e.currentTarget)}
                  id={'draft-' + id}
                  aria-label={m.block_text() + ' ' + (i + 1)}
                  rows={2}
                  value={value}
                  onChange={(event) => {
                    detect(id, event.currentTarget)
                    update(id, { value: event.target.value })
                  }}
                  onKeyDown={(event) => {
                    if (isComposing(event.nativeEvent)) return
                    if (mention?.id === id) {
                      if (event.key === 'Escape') {
                        event.preventDefault()
                        setMention(undefined)
                        return
                      }
                      if (
                        matches.length &&
                        (event.key === 'ArrowDown' || event.key === 'ArrowUp')
                      ) {
                        event.preventDefault()
                        const active =
                          (mention.active + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) %
                          matches.length
                        setMention({ ...mention, active })
                        document
                          .getElementById('choice-' + id + '-' + active)
                          ?.scrollIntoView({ block: 'nearest' })
                        return
                      }
                      if (event.key === 'Enter' && !event.shiftKey && matches[mention.active]) {
                        event.preventDefault()
                        choose(matches[mention.active].ref)
                        return
                      }
                      if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(event.key))
                        setMention(undefined)
                    }
                    if (event.key !== 'Enter' || event.shiftKey) return
                    event.preventDefault()
                    const input = event.currentTarget
                    const next = createContentBlock(value.slice(input.selectionEnd))
                    onChange([
                      ...rows.slice(0, i),
                      { ...rows[i], value: value.slice(0, input.selectionStart) },
                      next,
                      ...rows.slice(i + 1),
                    ])
                    focusDraft(next.id)
                  }}
                />
                <BlockLabels
                  labels={slots.labels}
                  ids={rows[i]?.labelIds}
                  edit={(labelIds) =>
                    update(id, { labelIds: labelIds.length ? labelIds : undefined })
                  }
                />
                <IssueLinks
                  repositoryId={repositoryId}
                  issues={issues}
                  onChange={(next) => update(id, { issues: next.length ? next : undefined })}
                />
                {mention?.id === id && (
                  <div
                    id={'mentions-' + id}
                    role="listbox"
                    aria-label={m.workspace_mention()}
                    className="mt-1 grid max-h-52 min-w-0 gap-1 overflow-y-auto rounded-lg border bg-popover p-1 shadow-md"
                  >
                    {matches.length === 0 && (
                      <p className="p-2 text-xs text-muted-foreground">{m.workspace_none()}</p>
                    )}
                    {matches.map(({ label, hint, ref: itemRef }, n) => (
                      <button
                        type="button"
                        role="option"
                        tabIndex={-1}
                        key={referenceKey(itemRef)}
                        id={'choice-' + id + '-' + n}
                        aria-selected={mention.active === n}
                        className="flex min-w-0 items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-accent aria-selected:bg-accent"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => choose(itemRef)}
                      >
                        <span className="truncate">{label}</span>
                        <span className="max-w-32 truncate text-xs text-muted-foreground">
                          {hint}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              reference(value, index, slots, branch)
            )}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-1">
        <Button variant="outline" size="sm" type="button" onClick={() => append('')}>
          <Plus />
          {m.block_text()}
        </Button>
        {(['file', 'issue', 'object'] as const).map((itemKind) => (
          <Button
            key={itemKind}
            variant="outline"
            size="sm"
            type="button"
            aria-pressed={insert === itemKind}
            onClick={() => {
              setInsert(insert === itemKind ? undefined : itemKind)
              setAddress('')
              setRepo('')
              setOwner('')
              setRevision('')
            }}
          >
            {itemKind === 'file'
              ? m.block_file()
              : itemKind === 'issue'
                ? 'Issue'
                : m.block_object()}
          </Button>
        ))}
      </div>
      {insert === 'file'
        ? slots.pickFile((fileId, revisionId) =>
            append({ kind: 'file', repositoryId, id: fileId, revisionId }),
          )
        : insert && (
            <div className="grid min-w-0 gap-2">
              {generic && (
                <>
                  <label>
                    {m.block_kind()}
                    <Input
                      list="resource-kinds"
                      value={kind}
                      onChange={(e) => {
                        setKind(e.target.value)
                        setAddress('')
                        setRevision('')
                      }}
                    />
                  </label>
                  <datalist id="resource-kinds">
                    {[
                      'document',
                      'block',
                      'issue',
                      'discussion',
                      'pull',
                      'file',
                      'wiki',
                      'User',
                      'Organization',
                      'Repository',
                    ].map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                  <label>
                    {m.block_repo()}
                    <Input
                      placeholder={repositoryId}
                      value={repo}
                      onChange={(e) => setRepo(e.target.value)}
                    />
                  </label>
                  {foreign && (
                    <label>
                      {m.block_owner()}
                      <Input value={owner} onChange={(e) => setOwner(e.target.value)} />
                    </label>
                  )}
                  {!['document', 'block', 'issue', 'discussion', 'pull'].includes(kind) && (
                    <label>
                      {m.block_version()}
                      <Input value={revision} onChange={(e) => setRevision(e.target.value)} />
                    </label>
                  )}
                  <datalist id="resource-targets">
                    {!foreign &&
                      (kind === 'document'
                        ? Array.from(index.documents.keys(), (id) => <option key={id} value={id} />)
                        : kind === 'block'
                          ? Array.from(index.positions, ([id, label]) => (
                              <option key={id} value={id}>
                                {label}
                              </option>
                            ))
                          : null)}
                  </datalist>
                </>
              )}
              <label className="grid min-w-0 flex-1 gap-1">
                {generic ? m.block_target() : m.block_issue()}
                <Input
                  list={generic ? 'resource-targets' : undefined}
                  value={address}
                  inputMode={insert === 'issue' ? 'numeric' : 'text'}
                  onChange={(e) => setAddress(e.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !isComposing(event.nativeEvent)) {
                      event.preventDefault()
                      if (ref) append(ref)
                    }
                  }}
                />
              </label>
              <Button
                type="button"
                variant="secondary"
                disabled={!ref}
                onClick={() => ref && append(ref)}
              >
                {m.block_insert()}
              </Button>
            </div>
          )}
      {insert && (
        <Button type="button" variant="ghost" onClick={() => setInsert(undefined)}>
          {m.cancel()}
        </Button>
      )}
    </div>
  )
}

/** Attach a local issue number without copying its title or granting access. */
function IssueLinks({
  repositoryId,
  issues = [],
  onChange,
}: {
  repositoryId: string
  issues: ContentBlock['issues']
  onChange: (refs: NonNullable<ContentBlock['issues']>) => void
}) {
  const [input, setInput] = useState<string>()
  const target = { kind: 'issue' as const, id: input?.trim() ?? '', repositoryId }
  const ready =
    validReference(target) && !issues.some((ref) => referenceKey(ref) === referenceKey(target))
  function addIssueReference() {
    if (!ready) return
    onChange([...issues, target])
    setInput(undefined)
  }
  return (
    <div className="flex flex-wrap items-center gap-1">
      {issues.map((ref) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          key={referenceKey(ref)}
          aria-label={m.block_unlink_issue() + ' #' + ref.id}
          onClick={() => onChange(issues.filter((item) => item !== ref))}
        >
          {ref.repositoryId !== repositoryId && ref.repositoryId.slice(0, 8) + ' · '}#{ref.id}
          <X />
        </Button>
      ))}
      {input === undefined ? (
        <Button type="button" variant="ghost" size="sm" onClick={() => setInput('')}>
          <Plus />
          {m.block_link_issue()}
        </Button>
      ) : (
        <>
          <Input
            autoFocus
            className="w-28"
            inputMode="numeric"
            placeholder={m.block_issue()}
            aria-label={m.block_issue()}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (isComposing(event.nativeEvent)) return
              if (event.key === 'Enter') {
                event.preventDefault()
                addIssueReference()
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                setInput(undefined)
              }
            }}
          />
          <Button type="button" size="sm" disabled={!ready} onClick={addIssueReference}>
            {m.block_link_issue()}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setInput(undefined)}>
            {m.cancel()}
          </Button>
        </>
      )}
    </div>
  )
}

/** Only resolve references through the current repository catalogue. */
export function BlockLabels({
  labels,
  ids = [],
  edit,
}: {
  labels?: Array<Label>
  ids?: Array<string>
  edit?: (ids: Array<string>) => void
}) {
  const [open, setOpen] = useState(false)
  if (!labels?.length) return null
  const selected = labels.filter((label) => ids.includes(label.id))
  const badges = selected.map((label) => (
    <Badge variant="secondary" className="max-w-full truncate" key={label.id}>
      {label.name}
    </Badge>
  ))
  if (!edit) return <div className="flex flex-wrap gap-1">{badges}</div>
  return (
    <details className="text-sm" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer">
        {m.label()} {badges}
      </summary>
      <div className="grid max-h-48 gap-1 overflow-auto">
        {open &&
          labels.map((label) => (
            <label className="flex items-center gap-2 break-all" key={label.id}>
              <Checkbox
                checked={ids.includes(label.id)}
                onCheckedChange={(checked) =>
                  edit(checked ? [...ids, label.id] : ids.filter((id) => id !== label.id))
                }
              />
              {label.name}
            </label>
          ))}
      </div>
    </details>
  )
}

/** Start a separate editable document. No commit or Issue creation until explicit submission. */
export function LabelCopies({
  templateDocumentId,
  labels,
  rows,
  preview,
}: {
  labels: Array<Label>
  rows: Array<ContentBlock>
  templateDocumentId: string
  preview: (copies: Array<ContentBlock>) => void
}) {
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [ids, setIds] = useState<Array<string>>([])
  const active = ids.filter((id) => labels.some((label) => label.id === id))
  return (
    <details
      className="px-4 py-1 text-sm"
      onToggle={(e) => {
        if (e.target === e.currentTarget) setOpen(e.currentTarget.open)
      }}
    >
      <summary className="cursor-pointer">{m.block_repeat()}</summary>
      {open && (
        <div className="grid gap-2 py-2">
          <p>{m.block_repeat_hint()}</p>
          <div className="grid max-h-52 gap-2 overflow-auto">
            {rows.map(({ id, value }) =>
              typeof value === 'string' && value.trim() ? (
                <label className="flex items-center gap-2 break-all" key={id}>
                  <Checkbox
                    checked={selected.has(id)}
                    onCheckedChange={(checked) => {
                      const next = new Set(selected)
                      if (checked) next.add(id)
                      else next.delete(id)
                      setSelected(next)
                    }}
                  />
                  {value}
                </label>
              ) : null,
            )}
          </div>
          <BlockLabels labels={labels} ids={active} edit={setIds} />
          <Button
            size="sm"
            type="button"
            disabled={!selected.size || !active.length}
            onClick={() =>
              preview(
                draftLabelCopies(templateDocumentId, rows, selected, active, () =>
                  crypto.randomUUID(),
                ),
              )
            }
          >
            {m.block_preview()} · {active.length} × {selected.size} ={' '}
            {active.length * selected.size}
          </Button>
        </div>
      )}
    </details>
  )
}
