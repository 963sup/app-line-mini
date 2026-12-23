import { UserName } from '@/interfaces/app/query/query-user-name.view'
import { parse } from 'valibot'
import { manageVersionControlContract } from '../../../../../contexts/collaboration/contracts/repository-version-control-manage-version-control.contract'
import { repositoryAddress, repositoryApiRoot } from '../sources/repository-api-root.model'
import { Participants } from '../repository-participants.view'
import { labelOptions } from '../label/repository-labels.view'
import { issueListOptions } from '../sources/repository-issue-requests.model'
import { useRepository } from '../repository-use-repository.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import type {
  CommittedBranch,
  ContentBlock,
  DataFormat,
  VersionCommand,
  VersionScope,
  VersionView,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { Ellipsis, FileText, GitBranch, History } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/interfaces/shadcn/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/interfaces/shadcn/components/ui/dropdown-menu'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import {
  compareCommits,
  dataFormats,
  hasBranchHead,
  reachableVersionHistory,
  validDataSource,
} from '../../../../../contexts/collaboration/contracts/repository-client.api.ts'
import {
  Backlinks,
  BlockEditor,
  BlockLabels,
  BlockList,
  LabelCopies,
  indexSnapshot,
} from './repository-block-editor.view'
import type { BlockIndex, BlockSlots } from './repository-block-editor.view'
import { useVersions, versionKey } from './repository-version-queries.model'
import { run as manageVersionControl } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/version-control/manage-version-control.functions'

type RenderRepository = (ownerId: string, repositoryId: string, label: string) => ReactNode
type VersionSection = 'files' | 'metadata' | 'content' | 'branches' | 'commits' | 'pulls' | 'fork'
function sectionHeading(section: VersionSection) {
  return {
    files: m.files_nav(),
    metadata: m.repository_metadata(),
    content: m.workspace_title(),
    branches: 'Branches',
    commits: m.commits_nav(),
    pulls: m.pull_requests_nav(),
    fork: 'Fork repository',
  }[section]
}

type VersionNavigation = (branch: string) => ReactNode
type Intent = VersionCommand extends infer T
  ? T extends VersionCommand
    ? Omit<T, keyof VersionScope | 'requestId'>
    : never
  : never

type BlockDraft = {
  labelIds: Array<string>
  branch: string
  base: string | null
  existing: boolean
  resourceId: string
  rows: Array<ContentBlock>
  message: string
  focusId?: string
}
export type VersionPresentation = {
  onEditingChange?: (editing: boolean) => void
  renderFiles?: (state?: {
    branch: string
    head: string | null
    busy: boolean
    save: (base: string | null, resourceId: string, rows: Array<ContentBlock>) => void
  }) => ReactNode
  onDocumentSaved?: (branch: string, id: string) => void
  blocks?: BlockSlots
  selectedBranch?: string
  selectedPull?: number
  onBranchChange?: (branch: string) => void
  renderNavigation?: VersionNavigation
} & (
  | { section: 'files'; blocks?: never }
  | { section: 'metadata'; blocks?: never }
  | ({
      renderNavigation: VersionNavigation
      onBranchChange: (branch: string) => void
    } & (
      | { section: 'content'; blocks: BlockSlots }
      | { section: 'branches' | 'commits' | 'pulls' | 'fork'; blocks?: never }
    ))
)

/** Scope changes remount the editor, so no drafts or successful results leak across actors or repositories. */
export function RepositoryVersions({
  scope,
  renderRepository,
  ...presentation
}: {
  scope: VersionScope
  renderRepository: RenderRepository
} & VersionPresentation) {
  const query = useVersions(scope)
  if (query.isPending)
    return (
      <section>
        <h2 className="text-lg font-semibold">{sectionHeading(presentation.section)}</h2>
        <p role="status">{m.loading_version_control()}</p>
      </section>
    )
  if (query.isError)
    return (
      <>
        {presentation.renderFiles?.()}
        <ReadFailure message={failureText(query.error)} onRetry={() => void query.refetch()} />
      </>
    )
  return (
    <VersionWorkspace
      key={JSON.stringify([scope.subject, scope.ownerId, scope.repositoryId])}
      scope={scope}
      view={query.data}
      renderRepository={renderRepository}
      {...presentation}
    />
  )
}

/** Versioned data is independent of latest File/Wiki state; explicit panels establish the shared workspace visual pattern. */
function VersionWorkspace({
  scope,
  view,
  renderRepository,
  section,
  selectedBranch,
  selectedPull,
  onEditingChange,
  onBranchChange,
  renderNavigation,
  renderFiles,
  onDocumentSaved,
  blocks: blockSlots,
}: {
  scope: VersionScope
  view: VersionView
  renderRepository: RenderRepository
} & VersionPresentation) {
  const client = useQueryClient()
  const [selected] = useState(view.defaultBranch ?? '')
  const branch =
    view.branches.find((item) => item.name === (selectedBranch ?? selected)) ??
    view.branches.find((item) => item.name === view.defaultBranch)
  const head = view.commits.find((commit) => commit.id === branch?.headCommitId)
  const hasBlocks = !!blockSlots
  const { sources, useView, useCommand } = useRepository()
  const labels = useView('labels', {
    ...labelOptions({ subject: scope.subject, repositoryId: scope.repositoryId }),
    enabled: hasBlocks,
  })
  const issues = useView('issues', {
    ...issueListOptions(scope.subject, scope.ownerId, scope.repositoryId),
    enabled: hasBlocks && !!head,
  })
  const [filter, setFilter] = useState('')
  const filterId = labels.data?.some((label) => label.id === filter) ? filter : ''
  const origins = useMemo(() => {
    const byPosition: NonNullable<BlockSlots['origins']> = new Map()
    for (const issue of issues.data?.issues ?? []) {
      const source = issue.sourceBlock
      if (!source || source.branch !== branch?.name) continue
      const key = source.documentId + ':' + source.blockId
      const group = byPosition.get(key) ?? []
      group.push(issue)
      byPosition.set(key, group)
    }
    return byPosition
  }, [issues.data, branch?.name])
  const issuesByNumber = useMemo(
    () => new Map(issues.data?.issues.map((issue) => [issue.number, issue])),
    [issues.data],
  )
  const blocks = blockSlots && {
    issuesByNumber,
    ...blockSlots,
    labels: labels.data,
    origins,
    filterId,
  }
  const index = useMemo(
    () => indexSnapshot(hasBlocks && head ? head.snapshot : [], scope.repositoryId),
    [hasBlocks, head, scope.repositoryId],
  )
  const [draft, setDraft] = useState<BlockDraft>()
  const editing = !!draft
  useEffect(() => {
    onEditingChange?.(editing)
    return () => onEditingChange?.(false)
  }, [editing, onEditingChange])
  const [message, setMessage] = useState('')
  const [forkId, setForkId] = useState<string>()
  const [templateId, setTemplateId] = useState<string>()
  const mutation = useCommand('version.change', {
    mutationFn: async (data: VersionCommand) => {
      if (
        data.action !== 'set-topics' &&
        data.action !== 'set-properties' &&
        data.action !== 'fork' &&
        data.action !== 'create-pull' &&
        data.action !== 'update-pull'
      )
        return manageVersionControl({ data })
      const root = await repositoryApiRoot(data.subject, data.ownerId, data.repositoryId)
      const post = async (path: string, fields: object, method = 'POST') => {
        const response = await fetch(root + path, {
          method,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ subject: data.subject, requestId: data.requestId, ...fields }),
        })
        return parse(manageVersionControlContract.output, await response.json())
      }
      if (data.action === 'fork')
        return post('/forks', {
          name: data.name,
          branch: data.branch,
          expectedHeadCommitId: data.expectedHeadCommitId,
        })
      if (data.action === 'update-pull')
        return post(
          '/pulls/' + data.number,
          {
            title: data.title,
            body: data.body,
            draft: data.draft,
            expectedRevision: data.expectedRevision,
          },
          'PATCH',
        )
      if (data.action === 'create-pull') {
        const source =
          data.headRepositoryId === data.repositoryId
            ? undefined
            : await repositoryAddress(data.subject, data.headOwnerId, data.headRepositoryId)
        return post('/pulls', {
          title: data.title,
          body: data.body,
          draft: data.draft,
          base: data.baseBranch,
          head: source ? source.owner + ':' + data.headBranch : data.headBranch,
          head_repo: source?.repo,
          expectedHeadCommitId: data.expectedHeadCommitId,
          expectedBaseCommitId: data.expectedBaseCommitId,
        })
      }
      const payload = {
        subject: data.subject,
        requestId: data.requestId,
        expectedVersion: data.expectedVersion,
      }
      const topics = data.action === 'set-topics'
      const response = await fetch(root + (topics ? '/topics' : '/properties/values'), {
        method: topics ? 'PUT' : 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          topics
            ? { ...payload, names: data.topics }
            : {
                ...payload,
                properties: data.properties.map((p) => ({ property_name: p.name, value: p.value })),
              },
        ),
      })
      if (!topics && response.status === 204) return { status: 'ok' as const }
      return parse(manageVersionControlContract.output, await response.json())
    },
    onSuccess: async (result, input) => {
      if (result.status === 'ok') {
        if (input.action === 'push' && input.format === 'blocks') setDraft(undefined)
        setMessage(m.action_submitted())
        if (input.action === 'rename-branch') onBranchChange?.(input.name)
        if (result.repositoryId) {
          if (input.action === 'generate-template') setTemplateId(result.repositoryId)
          else setForkId(result.repositoryId)
          await refreshFamilies(client, [sources.list(scope.subject, scope.subject)])
        }
      } else {
        setMessage(failureText(result))
      }
    },
    onSettled: () =>
      refreshFamilies(client, [
        versionKey(scope),
        sources.insight(scope.subject, scope.ownerId, scope.repositoryId, 'dependency'),
      ]),
    onError: () => setMessage(m.version_unconfirmed_retry()),
  })

  // Only the still-mounted source page may navigate after a confirmed push or replay.
  function submit(input: VersionCommand) {
    mutation.mutate(input, {
      onSuccess(result) {
        if (result.status === 'ok' && input.action === 'push' && input.format === 'blocks')
          onDocumentSaved?.(input.branch, input.resourceId)
      },
    })
  }
  function send(intent: Intent) {
    if (busy) return
    const input = { ...scope, ...intent, requestId: crypto.randomUUID() } as VersionCommand
    setMessage('')
    submit(input)
  }
  const busy = mutation.isPending || mutation.isError
  const heading = sectionHeading(section)
  const status = (
    <>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {mutation.isError && (
        <Button
          size="sm"
          variant="outline"
          className="w-fit"
          onClick={() => submit(mutation.variables)}
        >
          {m.retry_original_request()}
        </Button>
      )}
    </>
  )

  const metadata = section === 'metadata' && (
    <MetadataPanel
      key={view.metadata.version}
      view={view}
      busy={busy}
      send={send}
      created={
        templateId ? renderRepository(scope.subject, templateId, m.open_generated_repo()) : null
      }
    />
  )
  const empty = view.commits.length === 0 && (!branch || branch.headCommitId === null)
  const writable =
    section === 'content' && view.canWrite && (empty || Boolean(head && !branch?.protected))
  const currentBranch = branch?.name ?? 'main'
  function editBlocks(resourceId: string, rows: Array<ContentBlock>, focusId?: string) {
    if (draft || busy) return
    const existing = !!resourceId
    // Avoid reusing the identity of a removed note in retained history.
    if (!resourceId) {
      const used = new Set(
        view.commits.flatMap((commit) => commit.snapshot.map((entry) => entry.resourceId)),
      )
      let n = 1
      while (used.has('note-' + n)) n++
      setFilter('')
      resourceId = 'note-' + n
      focusId = rows[0]?.id
    }
    setMessage('')
    setDraft({
      labelIds: index.documentLabels.get(resourceId) ?? [],
      branch: currentBranch,
      base: head?.id ?? null,
      focusId,
      existing,
      resourceId,
      rows,
      message: '',
    })
  }
  const canEditBlocks = writable && !draft && !busy
  const controls = (
    <div className="flex min-w-0 flex-wrap items-center gap-3" aria-label="Version navigation">
      {renderNavigation?.(currentBranch)}
      {head && (
        <span className="break-all text-xs text-muted-foreground">HEAD {head.id.slice(0, 8)}</span>
      )}
    </div>
  )
  const editor = draft && blocks && writable && draft.branch === currentBranch && (
    <InlineDocument
      key={draft.resourceId && draft.existing ? draft.resourceId : 'new'}
      index={index}
      draft={draft}
      setDraft={setDraft}
      head={head}
      slots={blocks}
      repositoryId={scope.repositoryId}
      busy={busy}
      status={status}
      send={send}
    />
  )
  const navigation = blocks ? (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-lg font-semibold">{heading}</h2>
        {labels.isError && <p role="alert">{failureText(labels.error)}</p>}
        {head && issues.isError && <p role="alert">{failureText(issues.error)}</p>}
        {!!labels.data?.length && (
          <NativeSelect
            aria-label={m.label()}
            disabled={!!draft}
            value={filterId}
            onChange={(e) => setFilter(e.target.value)}
          >
            <NativeSelectOption value="">{m.labels_nav()}</NativeSelectOption>
            {labels.data.map((label) => (
              <NativeSelectOption key={label.id} value={label.id}>
                {label.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        )}
        {writable && !draft && (
          <DocumentActions
            key={currentBranch + ':' + (head?.id ?? '')}
            busy={busy}
            onCreate={() => editBlocks('', [{ id: crypto.randomUUID(), value: '' }])}
          >
            <DialogContent className="max-h-[85dvh] overflow-y-auto">
              <DialogTitle>{m.workspace_data()}</DialogTitle>
              <DialogDescription>{m.branch_data_edit()}</DialogDescription>
              <DataEditor branch={currentBranch} head={head} disabled={busy} send={send} />
              {status}
            </DialogContent>
          </DocumentActions>
        )}
      </div>
      {empty && !draft && (
        <p className="text-xs text-muted-foreground">{m.empty_version_init_description()}</p>
      )}
      {draft &&
        (!draft.existing ||
          !head?.snapshot.some(
            (entry) =>
              entry.kind === 'data' &&
              entry.format === 'blocks' &&
              entry.resourceId === draft.resourceId,
          )) &&
        editor}
    </>
  ) : (
    controls
  )
  if (section === 'files') {
    if (
      !view.canWrite ||
      branch?.protected ||
      (!head && !empty) ||
      (selectedBranch !== undefined && selectedBranch !== currentBranch)
    )
      return renderFiles?.()
    return (
      <>
        {renderFiles?.({
          branch: currentBranch,
          head: head?.id ?? null,
          busy,
          save: (base, resourceId, rows) => {
            if (
              base !== (head?.id ?? null) ||
              head?.snapshot.some((row) => row.resourceId === resourceId)
            ) {
              setMessage(m.block_stale())
              return
            }
            send({
              action: 'push',
              branch: currentBranch,
              expectedHeadCommitId: base,
              resourceId,
              message: m.extraction_commit(),
              format: 'blocks',
              content: JSON.stringify(rows),
            })
          },
        })}
        {status}
      </>
    )
  }
  if (section === 'metadata')
    return (
      <>
        {metadata}
        {status}
      </>
    )
  if (!hasBranchHead(branch) || !head) {
    if (blocks)
      return (
        <section className="grid min-w-0 gap-3">
          {navigation}
          {!editor && status}
          {writable && !editor && empty && (
            <p className="text-sm text-muted-foreground">{m.workspace_intro()}</p>
          )}
        </section>
      )
    return (
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{heading}</h2>
        {empty && navigation}
        {section === 'branches' && branch && (
          <article aria-label="Branches" className="ui-panel">
            <strong>{branch.name}</strong> <Badge variant="outline">default</Badge>
            <p className="text-sm text-muted-foreground">{m.no_commits_yet()}</p>
          </article>
        )}
        <div className="grid gap-3 ui-panel-spacious">
          <p className="text-sm text-muted-foreground">{m.empty_version_init_description()}</p>
          {status}
        </div>
      </section>
    )
  }
  const branchTarget = { branch: branch.name, expectedHeadCommitId: head.id }
  return (
    <section className="grid min-w-0 gap-4">
      <header className="grid gap-1 empty:hidden">
        {!blocks && <h2 className="text-lg font-semibold">{heading}</h2>}
        {view.upstream && (
          <p className="text-sm">
            Fork of{' '}
            {renderRepository(view.upstream.ownerId, view.upstream.repositoryId, 'upstream')}
          </p>
        )}
      </header>
      {navigation}
      {!editor && status}
      {section === 'content' && blocks && (
        <article
          aria-label="Data files"
          className="resource-list grid min-w-0 divide-y overflow-hidden"
        >
          <div className="flex items-center gap-2 bg-muted/60 border-b px-4 py-2 text-xs text-muted-foreground">
            <History className="size-3.5 shrink-0" />
            <strong className="shrink-0">{m.repo_latest()}</strong>
            <span className="truncate">{head.message}</span>
            <time
              className="ms-auto shrink-0 max-sm:hidden"
              dateTime={new Date(head.committedAt).toISOString()}
            >
              {formatDateTime(head.committedAt)}
            </time>
            <code>{head.id.slice(0, 8)}</code>
          </div>
          {head.snapshot.length ? (
            <ul className="divide-y">
              {head.snapshot.map((entry) => {
                if (entry.kind === 'data' && entry.format === 'blocks') {
                  const rows = index.documents.get(entry.resourceId)
                  if (editor && draft.existing && draft.resourceId === entry.resourceId)
                    return (
                      <li key={'data:' + entry.resourceId} id={'document.' + entry.resourceId}>
                        {editor}
                      </li>
                    )
                  if (
                    filterId &&
                    !index.documentLabels.get(entry.resourceId)?.includes(filterId) &&
                    !rows?.some((row) => row.labelIds?.includes(filterId))
                  )
                    return null
                  if (rows)
                    return (
                      <li
                        id={'document.' + entry.resourceId}
                        key={'data:' + entry.resourceId}
                        className="min-w-0"
                      >
                        <div className="flex items-center gap-2 px-4 pt-4 pb-2">
                          <FileText className="size-4 text-muted-foreground" />
                          <div className="min-w-0 flex-1 wrap-anywhere">
                            {/^items-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
                              entry.resourceId,
                            ) ? (
                              <>
                                <strong className="text-base">{m.extraction_document()}</strong>
                              </>
                            ) : (
                              <strong className="text-base">{entry.resourceId}</strong>
                            )}
                          </div>

                          {writable && (
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy || !!draft}
                              onClick={() => editBlocks(entry.resourceId, rows)}
                            >
                              {m.workspace_edit()}
                            </Button>
                          )}
                        </div>
                        <BlockLabels
                          labels={blocks.labels}
                          ids={index.documentLabels.get(entry.resourceId)}
                        />
                        {canEditBlocks &&
                          !filterId &&
                          !!blocks.labels?.length &&
                          rows.some((row) => typeof row.value === 'string' && row.value.trim()) && (
                            <LabelCopies
                              templateDocumentId={entry.resourceId}
                              key={JSON.stringify([currentBranch, head.id])}
                              labels={blocks.labels}
                              rows={rows}
                              preview={(copies) => editBlocks('', copies)}
                            />
                          )}
                        <Backlinks
                          index={index}
                          slots={blocks}
                          branch={currentBranch}
                          kind="document"
                          id={entry.resourceId}
                        />
                        <BlockList
                          scope={scope}
                          commitId={head.id}
                          onEdit={
                            canEditBlocks
                              ? (id) => editBlocks(entry.resourceId, rows, id)
                              : undefined
                          }
                          index={index}
                          slots={blocks}
                          blocks={rows}
                          resourceId={entry.resourceId}
                          branch={currentBranch}
                        />
                      </li>
                    )
                }
                if (filterId) return null
                const revision = view.commits.find((commit) => commit.id === entry.revisionId)
                return (
                  <li
                    id={entry.kind === 'data' ? 'document.' + entry.resourceId : undefined}
                    key={entry.kind + ':' + entry.resourceId}
                    className="min-w-0"
                  >
                    <details className="group">
                      <summary className="flex min-w-0 cursor-pointer list-none flex-wrap items-center gap-2 p-3 text-sm hover:bg-muted/40">
                        <FileText
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 break-all font-medium">
                          {entry.resourceId}
                        </span>
                        {entry.kind === 'data' && entry.format && (
                          <Badge variant="outline">{entry.format}</Badge>
                        )}
                        <span className="max-w-full break-words text-xs text-muted-foreground">
                          {revision?.message ?? entry.revisionId.slice(0, 8)}
                        </span>
                      </summary>
                      <pre className="border-t bg-muted/20 p-3 whitespace-pre-wrap break-words text-xs">
                        {entry.kind === 'data' ? entry.content : entry.revisionId}
                      </pre>
                    </details>
                    {entry.kind === 'data' && (
                      <Backlinks
                        index={index}
                        slots={blocks}
                        branch={currentBranch}
                        kind="document"
                        id={entry.resourceId}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">{m.no_data_documents()}</p>
          )}
        </article>
      )}
      {section === 'branches' && (
        <article aria-label="Branches" className="grid gap-3 ui-panel">
          <ul className="resource-list">
            {view.branches.map((item) => (
              <li
                key={item.name}
                className="resource-list-row flex flex-wrap items-center gap-2 text-sm"
              >
                <GitBranch className="size-4 text-muted-foreground" aria-hidden="true" />
                <strong className="break-all">{item.name}</strong>
                {item.name === view.defaultBranch && <Badge variant="outline">default</Badge>}
                {item.protected && <Badge variant="outline">protected</Badge>}
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {item.headCommitId?.slice(0, 8)}
                </span>
              </li>
            ))}
          </ul>
          {view.canWrite && (
            <div className="grid gap-2 border-t pt-3">
              <p className="text-sm font-medium">Manage {branch.name}</p>
              {!branch.protected && (view.canManage || branch.name !== view.defaultBranch) && (
                <NameForm
                  key={branch.name}
                  label="Rename branch to"
                  button="Rename branch"
                  disabled={busy}
                  onSubmit={(name) =>
                    send({
                      action: 'rename-branch',
                      ...branchTarget,
                      name,
                    })
                  }
                />
              )}
              <div className="flex flex-wrap gap-2">
                {view.canManage && branch.name !== view.defaultBranch && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      send({
                        action: 'set-default-branch',
                        ...branchTarget,
                      })
                    }
                  >
                    Set default branch
                  </Button>
                )}
                {view.canManage && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      send({
                        action: 'protect-branch',
                        ...branchTarget,
                        protected: !branch.protected,
                      })
                    }
                  >
                    {branch.protected ? 'Remove protection' : 'Protect branch'}
                  </Button>
                )}
                {branch.name !== view.defaultBranch && !branch.protected && (
                  <ConfirmAction
                    label="Delete branch"
                    description="Only the branch pointer is removed. Retained commits remain readable."
                    disabled={busy}
                    confirm={() =>
                      send({
                        action: 'delete-branch',
                        ...branchTarget,
                      })
                    }
                  />
                )}
              </div>
              {branch.protected && (
                <p className="text-xs text-muted-foreground">
                  Direct pushes blocked; merge requires a current approval from another writer and
                  no outstanding change request.
                </p>
              )}
            </div>
          )}
          {view.canWrite && (
            <NameForm
              label="New branch"
              button="Create branch"
              disabled={busy}
              onSubmit={(name) =>
                send({
                  action: 'create-branch',
                  name,
                  sourceBranch: branch.name,
                  expectedHeadCommitId: head.id,
                })
              }
            />
          )}
        </article>
      )}
      {section === 'fork' && (
        <article aria-label={m.forks_nav()} className="grid gap-3 ui-panel">
          <h3 className="font-semibold">
            {m.forks_nav()}{' '}
            <span className="text-sm text-muted-foreground">
              · {m.repo_visible_forks()} ({view.forks.length})
            </span>
          </h3>
          <p className="text-xs text-muted-foreground">{m.fork_description()}</p>
          {view.forks.length > 0 && (
            <ul className="resource-list">
              {view.forks.map((fork) => (
                <li key={fork.repositoryId} className="resource-list-row">
                  {renderRepository(fork.ownerId, fork.repositoryId, fork.name)}
                </li>
              ))}
            </ul>
          )}
          {forkId && view.forks.some((fork) => fork.repositoryId === forkId) && (
            <div>{renderRepository(scope.subject, forkId, 'Open new fork')}</div>
          )}
          {view.canFork ? (
            <NameForm
              label="Fork repository name"
              button={m.fork_nav()}
              disabled={busy}
              onSubmit={(name) => send({ action: 'fork', name, ...branchTarget })}
            />
          ) : (
            <p className="text-sm text-muted-foreground">{m.cannot_fork()}</p>
          )}
        </article>
      )}
      {section === 'commits' && (
        <CommitHistory key={branch.name + ':' + head.id} head={head} commits={view.commits} />
      )}
      {section === 'commits' && (
        <article aria-label="Tags" className="grid gap-3 ui-panel">
          <h3 className="font-semibold">Tags</h3>
          <ul className="resource-list">
            {view.tags.map((tag) => (
              <li
                key={tag.name}
                className="resource-list-row flex flex-wrap items-center gap-2 text-sm"
              >
                <strong>{tag.name}</strong>
                <span className="font-mono">{tag.commitId.slice(0, 8)}</span>
                {view.canWrite && (
                  <ConfirmAction
                    label={'Delete tag ' + tag.name}
                    description="Remove only the named reference, not the commit."
                    disabled={busy}
                    confirm={() =>
                      send({ action: 'delete-tag', name: tag.name, expectedCommitId: tag.commitId })
                    }
                  />
                )}
              </li>
            ))}
          </ul>
          {view.canWrite && (
            <NameForm
              label="Tag current HEAD"
              button="Create tag"
              disabled={busy}
              onSubmit={(name) => send({ action: 'create-tag', name, commitId: head.id })}
            />
          )}
        </article>
      )}
      {(section === 'fork' || section === 'content') && view.upstream && view.canManage && (
        <SyncFork scope={scope} upstream={view.upstream} branch={branch} busy={busy} send={send} />
      )}

      {section === 'pulls' && (
        <PullRequests
          key={selectedPull ?? 'list'}
          scope={scope}
          view={view}
          baseBranch={branch}
          disabled={busy}
          send={send}
          selectedPull={selectedPull}
        />
      )}
    </section>
  )
}

type Commit = VersionView['commits'][number]
type Change = NonNullable<ReturnType<typeof compareCommits>>[number]

/** Reuse the source's pure diff function on already authorized immutable snapshots. */
function Changes({ changes }: { changes: ReadonlyArray<Change> }) {
  if (!changes.length) return <p className="text-sm text-muted-foreground">{m.no_data_changes()}</p>
  return (
    <ul className="resource-list">
      {changes.map((change) => {
        const before = 'before' in change ? change.before : undefined
        const after = 'after' in change ? change.after : undefined
        return (
          <li
            key={(before ?? after)!.kind + ':' + (before ?? after)!.resourceId}
            className="resource-list-row"
          >
            <p className="break-all font-medium">
              {change.kind} · {(before ?? after)!.resourceId}
            </p>
            {before && (
              <pre className="whitespace-pre-wrap break-words text-xs text-muted-foreground">
                −{' '}
                {before.kind === 'data'
                  ? (before.format ? '[' + before.format + '] ' : '') + before.content
                  : before.revisionId}
              </pre>
            )}
            {after && (
              <pre className="whitespace-pre-wrap break-words text-xs text-foreground">
                +{' '}
                {after.kind === 'data'
                  ? (after.format ? '[' + after.format + '] ' : '') + after.content
                  : after.revisionId}
              </pre>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Keep the opening HEAD even when Query refreshes. Rejection must leave the draft available. */
function InlineDocument({
  index,
  draft,
  setDraft,
  head,
  slots,
  repositoryId,
  busy,
  status,
  send,
}: {
  index: BlockIndex
  draft: BlockDraft
  setDraft: (next: BlockDraft | undefined) => void
  head?: Commit
  slots: BlockSlots
  repositoryId: string
  busy: boolean
  status: ReactNode
  send: (intent: Intent) => void
}) {
  const { resourceId, rows, message, base, branch, existing } = draft
  const content = JSON.stringify(draft.labelIds.length ? { labelIds: draft.labelIds, rows } : rows)
  const previous = head?.snapshot.find((entry) => entry.resourceId === resourceId)
  const problem =
    base !== (head?.id ?? null)
      ? m.block_stale()
      : !existing && previous
        ? m.block_duplicate()
        : !validDataSource(content, 'blocks')
          ? m.block_invalid()
          : undefined
  const ready =
    !busy &&
    !problem &&
    !!resourceId &&
    (existing || rows.some((row) => typeof row.value !== 'string' || !!row.value.trim())) &&
    !(previous?.kind === 'data' && previous.content === content)
  return (
    <section
      aria-label={existing ? m.block_edit() : m.block_new()}
      className="grid min-w-0 gap-3 rounded-lg border bg-card p-3 sm:p-5"
    >
      <h3 className="font-semibold">{existing ? resourceId : m.workspace_new()}</h3>
      <p className="text-xs text-muted-foreground">{m.workspace_tip()}</p>
      <form
        className="grid min-w-0 gap-3 text-sm"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready)
            send({
              action: 'push',
              branch,
              expectedHeadCommitId: base,
              resourceId,
              format: 'blocks',
              content,
              message: message.trim() || resourceId,
            })
        }}
      >
        <fieldset disabled={busy} className="grid min-w-0 gap-3">
          {!existing && (
            <details className="text-muted-foreground">
              <summary className="w-fit cursor-pointer text-xs">
                {m.block_docid()} · {resourceId}
              </summary>
              <label className="grid gap-1">
                {m.block_docid()}
                <Input
                  value={resourceId}
                  required
                  maxLength={80}
                  pattern={String.raw`[A-Za-z0-9][A-Za-z0-9_.\-]{0,79}`}
                  placeholder="project-brief"
                  onChange={(e) => setDraft({ ...draft, resourceId: e.target.value })}
                />
              </label>
            </details>
          )}
          <BlockLabels
            labels={slots.labels}
            ids={draft.labelIds}
            edit={(labelIds) => setDraft({ ...draft, labelIds })}
          />
          <BlockEditor
            focusId={draft.focusId}
            index={index}
            branch={branch}
            rows={rows}
            slots={slots}
            repositoryId={repositoryId}
            onChange={(next) => setDraft({ ...draft, rows: next })}
          />
          <label className="grid gap-1">
            {m.workspace_summary()}
            <Input
              placeholder={resourceId}
              maxLength={200}
              value={message}
              onChange={(e) => setDraft({ ...draft, message: e.target.value })}
            />
          </label>
        </fieldset>
        {problem && (
          <p role="alert" className="text-destructive">
            {problem}
          </p>
        )}
        {status}
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => setDraft(undefined)}
          >
            {m.cancel()}
          </Button>
          <Button type="submit" disabled={!ready}>
            {m.workspace_save()}
          </Button>
        </div>
      </form>
    </section>
  )
}

function DocumentActions({
  busy,
  onCreate,
  children,
}: {
  busy: boolean
  onCreate: () => void
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="icon"
              disabled={busy}
              aria-label={m.workspace_actions()}
            />
          }
        >
          <Ellipsis aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-max">
          <DropdownMenuItem disabled={busy} onClick={onCreate}>
            {m.workspace_new()}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={busy} onClick={() => setOpen(true)}>
            {m.workspace_data()}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={open} onOpenChange={setOpen}>
        {children}
      </Dialog>
    </>
  )
}

/** A commit changes exactly one document; the server atomically persists its full snapshot and HEAD. */
function DataEditor({
  branch,
  head,
  disabled,
  send,
}: {
  branch: string
  head?: Commit
  disabled: boolean
  send: (intent: Intent) => void
}) {
  const [format, setFormat] = useState<DataFormat>('text')
  const [resourceId, setResourceId] = useState('')
  const [content, setContent] = useState('')
  const [message, setMessage] = useState('')
  const valid = validDataSource(content, format)
  const snapshot = head?.snapshot ?? []
  const existing = snapshot.find((entry) => entry.resourceId === resourceId)
  function select(id: string) {
    setResourceId(id)
    const entry = snapshot.find((item) => item.resourceId === id)
    setFormat(entry?.kind === 'data' ? (entry.format ?? 'text') : 'text')
    setContent(entry?.kind === 'data' ? entry.content : '')
  }
  function submit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!valid) return
    send({
      action: 'push',
      format,
      branch,
      expectedHeadCommitId: head?.id ?? null,
      resourceId,
      content,
      message,
    })
  }
  return (
    <form onSubmit={submit} className="grid gap-2">
      <label className="grid gap-1 text-sm">
        Data document ID
        <Input
          required
          pattern={String.raw`[A-Za-z0-9][A-Za-z0-9_.\-]{0,79}`}
          maxLength={80}
          value={resourceId}
          onChange={(e) => select(e.target.value)}
        />
      </label>
      {snapshot.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {snapshot.map((entry) => (
            <Button
              type="button"
              size="sm"
              variant="outline"
              key={entry.resourceId}
              onClick={() => select(entry.resourceId)}
            >
              {entry.resourceId}
            </Button>
          ))}
        </div>
      )}
      <label className="grid gap-1 text-sm">
        {m.repository_data_format()}
        <NativeSelect
          value={format}
          onChange={(e) => {
            const next = dataFormats.find((f) => f === e.target.value)
            if (next) setFormat(next)
          }}
        >
          <NativeSelectOption value="text">{m.repository_data_text()}</NativeSelectOption>
          <NativeSelectOption value="object">Object (JSON)</NativeSelectOption>
          <NativeSelectOption value="list">List (JSON)</NativeSelectOption>
          <NativeSelectOption value="blocks">{m.block_doc()} (JSON)</NativeSelectOption>
        </NativeSelect>
      </label>
      <label className="grid gap-1 text-sm">
        Data content
        <Textarea
          rows={5}
          aria-invalid={!valid}
          placeholder={
            format === 'object' ? '{"name":"A"}' : format === 'list' ? '["A", "B"]' : undefined
          }
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
      </label>
      {!valid && (
        <p role="alert" className="text-sm text-destructive">
          {format === 'blocks'
            ? m.block_invalid()
            : format === 'object'
              ? m.repository_invalid_object()
              : m.repository_invalid_list()}
        </p>
      )}
      <label className="grid gap-1 text-sm">
        Commit message
        <Input
          required
          maxLength={200}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="default"
          type="submit"
          disabled={disabled || !valid || !message.trim()}
        >
          Commit &amp; push
        </Button>
        {existing && head && (
          <Button
            size="sm"
            type="button"
            variant="destructive"
            disabled={disabled || !message.trim()}
            onClick={() =>
              send({
                action: 'push',
                branch,
                expectedHeadCommitId: head.id,
                resourceId,
                content: null,
                message,
              })
            }
          >
            Commit deletion
          </Button>
        )}
      </div>
    </form>
  )
}

/** Compact named form used by the two independent create intents. */
function NameForm({
  label,
  button,
  disabled,
  onSubmit,
}: {
  label: string
  button: string
  disabled: boolean
  onSubmit: (name: string) => void
}) {
  const [name, setName] = useState('')
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(name)
      }}
    >
      <label className="grid gap-1 text-sm">
        {label}
        <Input required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <Button
        size="sm"
        variant="default"
        className="w-fit"
        type="submit"
        disabled={disabled || !name.trim()}
      >
        {button}
      </Button>
    </form>
  )
}

/** Read only the selected branch's retained ancestry. */
function branchHistory(head: Commit, commits: Array<Commit>) {
  return (reachableVersionHistory(commits, head.id) ?? []).reverse()
}

/** Selecting a historical commit never moves HEAD. */
function CommitHistory({ head, commits }: { head: Commit; commits: Array<Commit> }) {
  const byId = new Map(commits.map((commit) => [commit.id, commit]))
  const history = branchHistory(head, commits)
  const [selected, setSelected] = useState(head.id)
  const [baseId, setBaseId] = useState(head.parentId ?? head.id)
  const commit = byId.get(selected) ?? head
  const base = byId.get(baseId)
  const changes = base ? compareCommits(base, commit) : undefined
  return (
    <article className="grid gap-3 ui-panel">
      <h3 className="flex items-center gap-2 font-semibold">
        <History className="size-4" aria-hidden="true" /> Commit history
      </h3>
      <ul className="grid gap-1">
        {history.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className="break-words text-left text-sm underline"
              onClick={() => {
                setSelected(item.id)
                setBaseId(item.parentId ?? item.id)
              }}
            >
              {item.message} · {item.id.slice(0, 8)}
            </button>
          </li>
        ))}
      </ul>
      <p className="break-words text-sm">
        <UserName id={commit.authorId} /> · {new Date(commit.committedAt).toISOString()} ·{' '}
        {commit.snapshot.length} documents
      </p>
      <label className="grid gap-1 text-sm">
        Compare from
        <NativeSelect
          className="w-full max-w-full"
          value={baseId}
          onChange={(e) => setBaseId(e.target.value)}
        >
          {commits.map((item) => (
            <NativeSelectOption key={item.id} value={item.id}>
              {item.message} · {item.id.slice(0, 8)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <h4 className="text-sm font-medium">Changes in {commit.id.slice(0, 8)}</h4>
      <Changes changes={changes ?? []} />
      <details>
        <summary>Snapshot</summary>
        <ul>
          {commit.snapshot.map((entry) => (
            <li key={entry.resourceId} className="break-words text-sm">
              {entry.resourceId} {entry.kind === 'data' && entry.format}
              <pre className="whitespace-pre-wrap break-words text-xs">
                {entry.kind === 'data' ? entry.content : entry.revisionId}
              </pre>
            </li>
          ))}
        </ul>
      </details>
    </article>
  )
}

/** Pull requests pin source and target heads. The server computes mergeability and authorizes both ends. */
function PullRequests({
  scope,
  view,
  baseBranch,
  disabled,
  send,
  selectedPull,
}: {
  scope: VersionScope
  view: VersionView
  baseBranch: CommittedBranch
  selectedPull?: number
  disabled: boolean
  send: (intent: Intent) => void
}) {
  const [sourceId, setSourceId] = useState(scope.repositoryId)
  const sources = [
    { repositoryId: scope.repositoryId, ownerId: scope.ownerId, name: m.current_repo_label() },
    ...view.forks,
    ...(view.upstream ? [{ ...view.upstream, name: m.upstream_repo_label() }] : []),
  ]
  const source = sources.find((item) => item.repositoryId === sourceId) ?? sources[0]
  const other = source.repositoryId !== scope.repositoryId
  const query = useVersions(
    {
      subject: scope.subject,
      ownerId: source.ownerId,
      repositoryId: source.repositoryId,
    },
    other,
  )
  const sourceView = other ? (query.isSuccess ? query.data : undefined) : view
  const [headName, setHeadName] = useState('')
  const [title, setTitle] = useState('')
  const [draft, setDraft] = useState(false)
  const [body, setBody] = useState('')
  const choices =
    sourceView?.branches
      .flatMap((item) => (hasBranchHead(item) ? [item] : []))
      .filter((item) => other || item.name !== baseBranch.name) ?? []
  const head = choices.find((item) => item.name === headName) ?? choices.at(0)
  const visiblePulls =
    selectedPull === undefined
      ? view.pulls
      : view.pulls.filter(({ request }) => request.number === selectedPull)
  const canPropose = other ? Boolean(sourceView?.canManage) : view.canWrite
  return (
    <article className="grid gap-3 ui-panel">
      {selectedPull === undefined && (view.canWrite || sources.length > 1) && (
        <details className="grid gap-3">
          <summary className="cursor-pointer font-medium">{m.new_pull_label()}</summary>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!head) return
              send({
                action: 'create-pull',
                title,
                body,
                draft,
                baseBranch: baseBranch.name,
                expectedBaseCommitId: baseBranch.headCommitId,
                headRepositoryId: source.repositoryId,
                headOwnerId: source.ownerId,
                headBranch: head.name,
                expectedHeadCommitId: head.headCommitId,
              })
            }}
          >
            <p className="text-sm">
              {m.pull_base_branch()} · {baseBranch.name} · {baseBranch.headCommitId.slice(0, 8)}
            </p>
            <label className="grid gap-1 text-sm">
              {m.pull_head_repository()}
              <NativeSelect
                className="w-full max-w-full"
                value={source.repositoryId}
                onChange={(e) => {
                  setSourceId(e.target.value)
                  setHeadName('')
                }}
              >
                {sources.map((item) => (
                  <NativeSelectOption key={item.repositoryId} value={item.repositoryId}>
                    {item.name}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            {other && query.isPending && <p role="status">{m.loading_source_branch()}</p>}
            {other && query.isError && <p role="alert">{failureText(query.error)}</p>}
            <label className="grid gap-1 text-sm">
              {m.pull_head_branch()}
              <NativeSelect
                className="w-full max-w-full"
                value={head?.name ?? ''}
                onChange={(e) => setHeadName(e.target.value)}
              >
                {choices.length === 0 && (
                  <NativeSelectOption value="">{m.no_available_branch()}</NativeSelectOption>
                )}
                {choices.map((item) => (
                  <NativeSelectOption key={item.name} value={item.name}>
                    {item.name} · {item.headCommitId.slice(0, 8)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </label>
            <label className="grid gap-1 text-sm">
              {m.pull_title_input()}
              <Input
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-sm">
              {m.description()}
              <Textarea maxLength={2048} value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={draft} onCheckedChange={(checked) => setDraft(checked === true)} />
              {m.pull_draft_label()}
            </label>
            <Button
              size="sm"
              variant="default"
              type="submit"
              className="w-fit"
              disabled={
                disabled ||
                !canPropose ||
                !head ||
                !title.trim() ||
                head.headCommitId === baseBranch.headCommitId
              }
            >
              {m.create_pull_label()}
            </Button>
          </form>
        </details>
      )}
      {!visiblePulls.length && (
        <p className="text-sm text-muted-foreground">{m.no_readable_pull_requests()}</p>
      )}
      {visiblePulls.map(
        ({ request, changes, mergeable, currentBaseCommitId, currentHeadCommitId }) => (
          <details
            id={'pull-' + request.number}
            open={selectedPull === request.number ? true : undefined}
            className="ui-panel"
            key={request.id}
          >
            <summary className="cursor-pointer font-medium">
              #{request.number} {request.title} ·{' '}
              {request.state === 'open'
                ? m.pull_open_state()
                : request.state === 'merged'
                  ? m.pull_merged_state()
                  : m.pull_closed_state()}
              {request.draft ? ' · ' + m.pull_edit_draft() : ''}
            </summary>
            <div className="mt-3 grid gap-2">
              <p className="break-words text-sm">
                {request.head.name} → {request.base.name} · <UserName id={request.authorId} /> ·{' '}
                <time dateTime={new Date(request.createdAt).toISOString()}>
                  {formatDateTime(request.createdAt)}
                </time>
              </p>
              {request.body && <p className="whitespace-pre-wrap text-sm">{request.body}</p>}
              <Changes changes={changes} />
              <PullReviewPanel
                key={request.id + ':' + (request.revision ?? 1)}
                request={request}
                view={view}
                scope={scope}
                disabled={disabled}
                send={send}
                currentBaseCommitId={currentBaseCommitId}
                currentHeadCommitId={currentHeadCommitId}
              />
              {request.state === 'open' && view.canWrite && (
                <>
                  {!mergeable && (
                    <p className="text-sm text-muted-foreground">{m.cannot_merge()}</p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      disabled={disabled || !mergeable}
                      onClick={() =>
                        send({
                          action: 'merge-pull',
                          number: request.number,
                          expectedRevision: request.revision ?? 1,
                        })
                      }
                    >
                      {m.pull_merge_btn()}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={() =>
                        send({
                          action: 'close-pull',
                          number: request.number,
                          expectedRevision: request.revision ?? 1,
                        })
                      }
                    >
                      {m.pull_close_btn()}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </details>
        ),
      )}
    </article>
  )
}

/** A named destructive reference operation requires confirmation; history is not deleted. */
function ConfirmAction({
  label,
  description,
  disabled,
  confirm,
}: {
  label: string
  description: string
  disabled: boolean
  confirm: () => void
}) {
  return (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" size="sm" disabled={disabled} />}>
        {label}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{label}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <Button size="sm" variant="destructive" disabled={disabled} onClick={confirm}>
          Confirm {label}
        </Button>
      </DialogContent>
    </Dialog>
  )
}

/** Uses the same panel surface as the fork creation form. */
function SyncFork({
  scope,
  upstream,
  branch,
  busy,
  send,
}: {
  scope: VersionScope
  upstream: NonNullable<VersionView['upstream']>
  branch: CommittedBranch
  busy: boolean
  send: (intent: Intent) => void
}) {
  const query = useVersions({ ...upstream, subject: scope.subject })
  const source = query.isSuccess ? query.data : undefined
  const head = source?.branches.filter(hasBranchHead).find((b) => b.name === source.defaultBranch)
  return (
    <article className="grid gap-2 ui-panel">
      <h3 className="font-semibold">Sync fork</h3>
      <p className="text-xs text-muted-foreground">
        Fast-forward from upstream default branch; requires source ownership and current write
        access.
      </p>
      {query.isPending && <p role="status">{m.loading_source_branch()}</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {head && (
        <Button
          size="sm"
          variant="default"
          className="w-fit"
          disabled={
            busy ||
            !source?.canManage ||
            branch.protected ||
            head.headCommitId === branch.headCommitId
          }
          onClick={() =>
            send({
              action: 'sync-fork',
              branch: branch.name,
              expectedHeadCommitId: branch.headCommitId,
              upstreamBranch: head.name,
              expectedUpstreamHeadCommitId: head.headCommitId,
            })
          }
        >
          Sync upstream
        </Button>
      )}
    </article>
  )
}

function PullReviewPanel({
  request,
  view,
  scope,
  disabled,
  send,
  currentBaseCommitId,
  currentHeadCommitId,
}: {
  request: VersionView['pulls'][number]['request']
  view: VersionView
  scope: VersionScope
  disabled: boolean
  send: (intent: Intent) => void
  currentBaseCommitId?: string
  currentHeadCommitId?: string
}) {
  const ref = { number: request.number, expectedRevision: request.revision ?? 1 }
  const writable = view.canWrite && request.state === 'open'
  const ownRequest = scope.subject === request.authorId
  const [title, setTitle] = useState(request.title)
  const [body, setBody] = useState(request.body ?? '')
  const [draft, setDraft] = useState(Boolean(request.draft))
  const [reviewBody, setReviewBody] = useState('')
  const [verdict, setVerdict] = useState<'approved' | 'changes-requested' | 'commented'>(
    ownRequest ? 'commented' : 'approved',
  )
  const [comment, setComment] = useState('')
  const [resource, setResource] = useState('')
  const verdictNames = {
    approved: m.pull_approve(),
    'changes-requested': m.pull_request_changes(),
    commented: m.pull_comment(),
  }
  const events = [
    ...(request.reviews ?? []).map((entry) => ({
      key: 'review:' + entry.id,
      at: entry.submittedAt,
      entry,
    })),
    ...(request.comments ?? []).map((entry) => ({
      key: 'comment:' + entry.id,
      at: entry.createdAt,
      entry,
    })),
  ].sort((a, b) => b.at - a.at || a.key.localeCompare(b.key))
  return (
    <div className="grid gap-3">
      <h4 className="font-medium">{m.pull_discussion()}</h4>
      <Participants author={request.authorId} actors={events.map((event) => event.entry.actorId)} />
      <ul className="grid gap-1 text-sm">
        {(request.requestedReviewers ?? []).map((reviewerId) => (
          <li key={reviewerId}>
            {m.repo_reviewer()} · {reviewerId} · {m.pull_pending_review()}{' '}
            {writable && (
              <Button
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => send({ action: 'remove-review-request', ...ref, reviewerId })}
              >
                {m.pull_remove_request()}
              </Button>
            )}
          </li>
        ))}
        {events.map((event) => (
          <li key={event.key} className="ui-panel grid gap-1">
            <p>
              {'verdict' in event.entry && (
                <span className="me-2 rounded-full border px-2 text-xs">{m.repo_reviewer()}</span>
              )}
              <UserName id={event.entry.actorId} /> ·{' '}
              <time dateTime={new Date(event.at).toISOString()}>{formatDateTime(event.at)}</time>
            </p>
            {'verdict' in event.entry ? (
              <p>
                {verdictNames[event.entry.verdict]} · {event.entry.headCommitId.slice(0, 8)}{' '}
                {event.entry.dismissedAt !== undefined && m.pull_dismissed()}
              </p>
            ) : (
              event.entry.resourceId && (
                <p>
                  {event.entry.resourceId} @ {event.entry.headCommitId?.slice(0, 8)}
                </p>
              )
            )}
            <p className="whitespace-pre-wrap break-words">{event.entry.body}</p>
            {'verdict' in event.entry &&
              view.canManage &&
              request.state === 'open' &&
              event.entry.dismissedAt === undefined && (
                <Button
                  size="sm"
                  variant="outline"
                  className="w-fit"
                  disabled={disabled}
                  onClick={() =>
                    send({ action: 'dismiss-review', ...ref, reviewId: event.entry.id })
                  }
                >
                  {m.pull_dismiss_review()}
                </Button>
              )}
          </li>
        ))}
      </ul>
      {writable && (
        <>
          <details>
            <summary>{m.pull_edit_btn()}</summary>
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                send({ action: 'update-pull', ...ref, title, body, draft })
              }}
            >
              <Input
                aria-label={m.pull_edit_title()}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Textarea
                aria-label={m.pull_edit_description()}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={draft}
                  onCheckedChange={(checked) => setDraft(checked === true)}
                />
                {m.pull_edit_draft()}
              </label>
              <Button type="submit" size="sm" variant="default" disabled={disabled}>
                {m.pull_save_btn()}
              </Button>
            </form>
          </details>
          <NameForm
            label={m.pull_reviewer_id()}
            button={m.pull_request_review()}
            disabled={disabled}
            onSubmit={(reviewerId) => send({ action: 'request-review', ...ref, reviewerId })}
          />
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send({ action: 'submit-review', ...ref, verdict, body: reviewBody })
            }}
          >
            <label>
              {m.pull_decision()}
              <NativeSelect
                className="w-full max-w-full"
                value={verdict}
                onChange={(e) => setVerdict(e.target.value as typeof verdict)}
              >
                <NativeSelectOption value="approved" disabled={ownRequest}>
                  {verdictNames.approved}
                </NativeSelectOption>
                <NativeSelectOption value="changes-requested" disabled={ownRequest}>
                  {verdictNames['changes-requested']}
                </NativeSelectOption>
                <NativeSelectOption value="commented">{verdictNames.commented}</NativeSelectOption>
              </NativeSelect>
            </label>
            <Textarea
              aria-label={m.pull_review_body()}
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              variant="default"
              disabled={disabled || (ownRequest && verdict !== 'commented')}
            >
              {m.pull_submit()}
            </Button>
          </form>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send({
                action: 'comment-pull',
                ...ref,
                body: comment,
                ...(resource.trim() ? { resourceId: resource.trim() } : {}),
              })
            }}
          >
            <Input
              aria-label={m.pull_changed_doc()}
              value={resource}
              onChange={(e) => setResource(e.target.value)}
            />
            <Textarea
              aria-label={m.pull_comment_input()}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              variant="default"
              disabled={disabled || !comment.trim()}
            >
              {m.pull_add_comment()}
            </Button>
          </form>
        </>
      )}
      {writable &&
        currentBaseCommitId &&
        currentHeadCommitId &&
        currentBaseCommitId !== currentHeadCommitId && (
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              send({
                action: 'update-pull-branch',
                ...ref,
                expectedBaseCommitId: currentBaseCommitId,
                expectedHeadCommitId: currentHeadCommitId,
              })
            }
          >
            {m.pull_update_branch()}
          </Button>
        )}
      {view.canWrite &&
        currentBaseCommitId &&
        currentHeadCommitId &&
        request.state !== 'merged' &&
        (request.state === 'closed' ||
          currentBaseCommitId !== request.base.headCommitId ||
          currentHeadCommitId !== request.head.headCommitId) && (
          <Button
            size="sm"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              send({
                action: request.state === 'closed' ? 'reopen-pull' : 'refresh-pull',
                ...ref,
                expectedBaseCommitId: currentBaseCommitId,
                expectedHeadCommitId: currentHeadCommitId,
              })
            }
          >
            {request.state === 'closed' ? m.pull_reopen() : m.pull_refresh_heads()}
          </Button>
        )}
    </div>
  )
}

function MetadataPanel({
  view,
  busy,
  send,
  created,
}: {
  view: VersionView
  busy: boolean
  send: (intent: Intent) => void
  created: ReactNode
}) {
  const metadata = view.metadata
  const [topics, setTopics] = useState(metadata.topics.join(', '))
  const [properties, setProperties] = useState(
    metadata.properties.map((p) => p.name + '=' + p.value).join('\n'),
  )
  const [name, setName] = useState('')
  const head = view.branches.filter(hasBranchHead).find((b) => b.name === view.defaultBranch)
  const rows = properties
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const equals = line.indexOf('=')
      return {
        name: equals < 0 ? '' : line.slice(0, equals),
        value: equals < 0 ? '' : line.slice(equals + 1),
      }
    })
  return (
    <div className="mt-2 grid gap-3">
      <div className="flex flex-wrap gap-1">
        {metadata.topics.map((topic) => (
          <Badge variant="outline" key={topic}>
            {topic}
          </Badge>
        ))}
      </div>
      <dl className="grid gap-1 text-sm">
        {metadata.properties.map((property) => (
          <div className="flex flex-wrap gap-2" key={property.name}>
            <dt className="font-medium">{property.name}</dt>
            <dd>{property.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm">{metadata.isTemplate ? m.template_on() : m.template_off()}</p>
      {view.canManage && (
        <>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send({
                action: 'set-topics',
                topics: topics
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
                expectedVersion: metadata.version,
              })
            }}
          >
            <label className="grid gap-1 text-sm">
              {m.repo_topics_label()}
              <Input value={topics} onChange={(e) => setTopics(e.target.value)} />
            </label>
            <Button type="submit" size="sm" variant="default" className="w-fit" disabled={busy}>
              {m.save_repo_topics()}
            </Button>
          </form>
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send({
                action: 'set-properties',
                properties: [
                  ...rows,
                  ...metadata.properties
                    .filter((p) => !rows.some((row) => row.name.trim() === p.name))
                    .map((p) => ({ name: p.name, value: null })),
                ],
                expectedVersion: metadata.version,
              })
            }}
          >
            <label className="grid gap-1 text-sm">
              {m.repo_properties_label()}
              <Textarea value={properties} onChange={(e) => setProperties(e.target.value)} />
            </label>
            <Button
              type="submit"
              size="sm"
              variant="default"
              className="w-fit"
              disabled={busy || rows.some((p) => !p.name.trim() || !p.value.trim())}
            >
              {m.save_repo_properties()}
            </Button>
          </form>
          <Button
            size="sm"
            className="w-fit"
            variant="outline"
            disabled={busy || (!head && !metadata.isTemplate)}
            onClick={() =>
              send({
                action: 'set-template',
                enabled: !metadata.isTemplate,
                expectedVersion: metadata.version,
              })
            }
          >
            {metadata.isTemplate ? m.template_disable() : m.template_enable()}
          </Button>
          {metadata.isTemplate && head && (
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                send({
                  action: 'generate-template',
                  name,
                  expectedVersion: metadata.version,
                  expectedHeadCommitId: head.headCommitId,
                })
              }}
            >
              <label className="grid gap-1 text-sm">
                {m.repo_new_name()}
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <Button
                type="submit"
                size="sm"
                variant="default"
                disabled={busy || !name.trim()}
                className="w-fit"
              >
                {m.repo_use_template()}
              </Button>
              <p className="text-xs text-muted-foreground">{m.template_help()}</p>
            </form>
          )}
        </>
      )}
      {created}
    </div>
  )
}
