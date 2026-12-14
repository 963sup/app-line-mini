import * as m from '@/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent, type ReactNode } from 'react'
import { FileText, GitBranch, GitCommitHorizontal, History, Plus } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@/shadcn/components/ui/dialog'
import { Button } from '@/shadcn/components/ui/button'
import { Checkbox } from '@/shadcn/components/ui/checkbox'
import { Badge } from '@/shadcn/components/ui/badge'
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { failureText } from '@/app/feedback/failure-text'
import {
  compareCommits,
  hasBranchHead,
  reachableVersionHistory,
  type VersionCommand,
  type VersionScope,
  type VersionView,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from './version-queries'
import { run as manageVersionControl } from '../../../../routes/functions/repository/version-control/manage-version-control.functions'
import { repositoryKeys } from '../query-keys'

type RenderRepository = (ownerId: string, repositoryId: string, label: string) => ReactNode
export type VersionSection = 'workspace' | 'content' | 'branches' | 'commits' | 'pulls' | 'fork'
export type VersionNavigation = (branch: string, branches: number, commits: number) => ReactNode
type Intent = VersionCommand extends infer T
  ? T extends VersionCommand
    ? Omit<T, keyof VersionScope | 'requestId'>
    : never
  : never

type Presentation = {
  section?: VersionSection
  selectedBranch?: string
  selectedPull?: number
  onBranchChange?: (branch: string) => void
  renderNavigation?: VersionNavigation
}

/** Scope changes remount the editor, so no drafts or successful results leak across actors or repositories. */
export function RepositoryVersions({
  scope,
  renderRepository,
  ...presentation
}: {
  scope: VersionScope
  renderRepository: RenderRepository
} & Presentation) {
  const query = useQuery(versionOptions(scope))
  if (query.isPending)
    return (
      <section>
        <h2 className="text-lg font-semibold">
          {
            {
              workspace: 'Version control',
              content: 'Versioned data',
              branches: 'Branches',
              commits: m.commits_nav(),
              pulls: m.pull_requests_nav(),
              fork: 'Fork repository',
            }[presentation.section ?? 'workspace']
          }
        </h2>
        <p role="status">{m.loading_version_control()}</p>
      </section>
    )
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          {m.retry()}
        </Button>
      </p>
    )
  return (
    <VersionWorkspace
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
  section = 'workspace',
  selectedBranch,
  selectedPull,
  onBranchChange,
  renderNavigation,
}: {
  scope: VersionScope
  view: VersionView
  renderRepository: RenderRepository
} & Presentation) {
  const client = useQueryClient()
  const [selected, setSelected] = useState(view.defaultBranch ?? '')
  const branch =
    view.branches.find((item) => item.name === (selectedBranch ?? selected)) ??
    view.branches.find((item) => item.name === view.defaultBranch)
  const head = view.commits.find((commit) => commit.id === branch?.headCommitId)
  const [lastInput, setLastInput] = useState<VersionCommand>()
  const [message, setMessage] = useState('')
  const [forkId, setForkId] = useState<string>()
  const [templateId, setTemplateId] = useState<string>()
  const mutation = useMutation({
    mutationFn: (data: VersionCommand) => manageVersionControl({ data }),
    onSuccess: async (result, input) => {
      if (result.status === 'ok') {
        setLastInput(undefined)
        setMessage(m.action_submitted())
        if (input.action === 'rename-branch') {
          if (onBranchChange) onBranchChange(input.name)
          else setSelected(input.name)
        }
        if (result.repositoryId) {
          if (input.action === 'generate-template') setTemplateId(result.repositoryId)
          else setForkId(result.repositoryId)
          await client.invalidateQueries({
            queryKey: repositoryKeys.list(scope.subject, scope.subject),
          })
        }
      } else {
        setLastInput(undefined)
        setMessage(failureText(result))
      }
      await client.invalidateQueries({ queryKey: ['repository.versions', scope.subject] })
    },
    onError: () => setMessage(m.version_unconfirmed_retry()),
  })

  function send(intent: Intent) {
    if (mutation.isPending || lastInput) return
    const input = { ...scope, ...intent, requestId: crypto.randomUUID() } as VersionCommand
    setLastInput(input)
    setMessage('')
    mutation.mutate(input)
  }
  const busy = mutation.isPending || Boolean(lastInput)
  const full = section === 'workspace'
  const isContent = full || section === 'content'
  const heading = {
    workspace: 'Version control',
    content: 'Versioned data',
    branches: 'Branches',
    commits: m.commits_nav(),
    pulls: m.pull_requests_nav(),
    fork: 'Fork repository',
  }[section]
  const status = (
    <>
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {mutation.isError && lastInput && (
        <Button
          size="sm"
          variant="outline"
          className="w-fit"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(lastInput)}
        >
          {m.retry_original_request()}
        </Button>
      )}
    </>
  )

  const metadataPanel = (isContent || section === 'fork') && (
    <MetadataPanel
      key={view.metadata.version}
      view={view}
      busy={busy}
      send={send}
      created={
        templateId
          ? renderRepository(scope.subject, templateId, 'Open repository created from template')
          : null
      }
    />
  )
  const empty = view.commits.length === 0 && (!branch || branch.headCommitId === null)
  const dataDialog = section === 'content' &&
    view.canWrite &&
    (empty || (head && !branch?.protected)) && (
      <Dialog key={(branch?.name ?? 'main') + ':' + (head?.id ?? '')}>
        <DialogTrigger
          render={<Button className="ml-auto" disabled={busy} variant="outline" size="sm" />}
        >
          <Plus aria-hidden="true" /> Add data
        </DialogTrigger>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle>Commit data</DialogTitle>
          <DialogDescription>{m.branch_data_edit()}</DialogDescription>
          <DataEditor branch={branch?.name ?? 'main'} head={head} disabled={busy} send={send} />
          {status}
        </DialogContent>
      </Dialog>
    )
  const history = head ? branchHistory(head, view.commits) : []
  const navigation = (
    <div className="flex min-w-0 flex-wrap items-center gap-3" aria-label="Version navigation">
      {branch && (
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <GitBranch className="size-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">Branch</span>
          <NativeSelect
            aria-label="Branch"
            className="max-w-48"
            value={branch.name}
            onChange={(e) =>
              onBranchChange ? onBranchChange(e.target.value) : setSelected(e.target.value)
            }
          >
            {view.branches.map((item) => (
              <NativeSelectOption key={item.name} value={item.name}>
                {item.name}
                {item.name === view.defaultBranch ? ' (default)' : ''}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
      )}
      {renderNavigation ? (
        renderNavigation(branch?.name ?? 'main', view.branches.length, history.length)
      ) : (
        <span className="text-sm">
          {view.branches.length} branches · {history.length} commits
        </span>
      )}
      {head && (
        <span className="break-all text-xs text-muted-foreground">HEAD {head.id.slice(0, 8)}</span>
      )}
      {dataDialog}
    </div>
  )
  if (!hasBranchHead(branch) || !head)
    return (
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{heading}</h2>
        {empty && navigation}
        {(full || section === 'branches') && branch && (
          <article aria-label="Branches" className="ui-panel">
            <strong>{branch.name}</strong> <Badge variant="outline">default</Badge>
            <p className="text-sm text-muted-foreground">{m.no_commits_yet()}</p>
          </article>
        )}
        <div className="grid gap-3 ui-panel-spacious">
          <p className="text-sm text-muted-foreground">{m.legacy_version_init_description()}</p>
          {empty && full && view.canWrite && (
            <>
              <DataEditor branch="main" disabled={busy} send={send} />
              <Button
                size="sm"
                variant="outline"
                className="w-fit"
                disabled={busy}
                onClick={() => send({ action: 'initialize' })}
              >
                Initialize empty version history
              </Button>
            </>
          )}
          {status}
        </div>
        {metadataPanel}
      </section>
    )
  return (
    <section className="grid min-w-0 gap-4">
      <header className="grid gap-1">
        <h2 className="text-lg font-semibold">{heading}</h2>
        {isContent && (
          <p className="text-xs text-muted-foreground">{m.versioned_data_description()}</p>
        )}
        {view.upstream && (
          <p className="text-sm">
            Fork of{' '}
            {renderRepository(view.upstream.ownerId, view.upstream.repositoryId, 'upstream')}
          </p>
        )}
      </header>
      {navigation}
      {status}
      {metadataPanel}
      {isContent && (
        <article aria-label="Data files" className="resource-list grid overflow-hidden">
          <div className="flex min-w-0 flex-wrap items-center gap-2 border-b bg-muted/50 p-3 text-sm">
            <GitCommitHorizontal className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 break-words font-medium">{head.message}</span>
            <span className="text-xs text-muted-foreground">{head.id.slice(0, 8)}</span>
          </div>
          {head.snapshot.length ? (
            <ul className="divide-y">
              {head.snapshot.map((entry) => {
                const revision = view.commits.find((commit) => commit.id === entry.revisionId)
                return (
                  <li key={entry.kind + ':' + entry.resourceId} className="min-w-0">
                    <details className="group">
                      <summary className="flex min-w-0 cursor-pointer list-none flex-wrap items-center gap-2 p-3 text-sm hover:bg-muted/40">
                        <FileText
                          className="size-4 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 break-all font-medium">
                          {entry.resourceId}
                        </span>
                        <span className="max-w-full break-words text-xs text-muted-foreground">
                          {revision?.message ?? entry.revisionId.slice(0, 8)}
                        </span>
                      </summary>
                      <pre className="border-t bg-muted/20 p-3 whitespace-pre-wrap break-words text-xs">
                        {entry.kind === 'data' ? entry.content : entry.revisionId}
                      </pre>
                    </details>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">{m.no_data_documents()}</p>
          )}
          {full && view.canWrite && !branch.protected && (
            <div className="border-t p-3">
              <DataEditor
                key={branch.name + ':' + head.id}
                branch={branch.name}
                head={head}
                disabled={busy}
                send={send}
              />
            </div>
          )}
        </article>
      )}
      {(full || section === 'branches') && (
        <article aria-label="Branches" className="grid gap-3 ui-panel">
          {full && <h3 className="font-semibold">Branches</h3>}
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
                      branch: branch.name,
                      expectedHeadCommitId: head.id,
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
                        branch: branch.name,
                        expectedHeadCommitId: head.id,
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
                        branch: branch.name,
                        expectedHeadCommitId: head.id,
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
                        branch: branch.name,
                        expectedHeadCommitId: head.id,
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
      {(full || section === 'fork') && (
        <article aria-label={m.forks_nav()} className="grid gap-3 ui-panel">
          <h3 className="font-semibold">{m.forks_nav()}</h3>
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
              onSubmit={(name) =>
                send({ action: 'fork', name, branch: branch.name, expectedHeadCommitId: head.id })
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">{m.cannot_fork()}</p>
          )}
        </article>
      )}
      {(full || section === 'commits') && (
        <CommitHistory key={branch.name + ':' + head.id} head={head} commits={view.commits} />
      )}
      {(full || section === 'commits') && (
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
      {(full || section === 'fork' || isContent) && view.upstream && view.canManage && (
        <SyncFork scope={scope} upstream={view.upstream} branch={branch} busy={busy} send={send} />
      )}

      {(full || section === 'pulls') && (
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
function Changes({ changes }: { changes: readonly Change[] }) {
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
                − {before.kind === 'data' ? before.content : before.revisionId}
              </pre>
            )}
            {after && (
              <pre className="whitespace-pre-wrap break-words text-xs text-foreground">
                + {after.kind === 'data' ? after.content : after.revisionId}
              </pre>
            )}
          </li>
        )
      })}
    </ul>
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
  const [resourceId, setResourceId] = useState('')
  const [content, setContent] = useState('')
  const [message, setMessage] = useState('')
  const snapshot = head?.snapshot ?? []
  const existing = snapshot.find((entry) => entry.resourceId === resourceId)
  function select(id: string) {
    setResourceId(id)
    const entry = snapshot.find((item) => item.resourceId === id)
    setContent(entry?.kind === 'data' ? entry.content : '')
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    send({
      action: 'push',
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
        Data content
        <Textarea
          rows={5}
          maxLength={2048}
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />
      </label>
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
        <Button size="sm" variant="default" type="submit" disabled={disabled || !message.trim()}>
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
function branchHistory(head: Commit, commits: Commit[]) {
  return (reachableVersionHistory(commits, head.id) ?? []).reverse()
}

/** Selecting a historical commit never moves HEAD. */
function CommitHistory({ head, commits }: { head: Commit; commits: Commit[] }) {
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
        {commit.authorId} · {new Date(commit.committedAt).toISOString()} · {commit.snapshot.length}{' '}
        documents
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
              {entry.resourceId}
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
  baseBranch: import('../../../../contexts/repository/contracts/client.ts').CommittedBranch
  selectedPull?: number
  disabled: boolean
  send: (intent: Intent) => void
}) {
  const [sourceId, setSourceId] = useState(scope.repositoryId)
  const sources = [
    { repositoryId: scope.repositoryId, ownerId: scope.ownerId, name: 'This repository' },
    ...view.forks,
    ...(view.upstream ? [{ ...view.upstream, name: 'Upstream' }] : []),
  ]
  const source = sources.find((item) => item.repositoryId === sourceId) ?? sources[0]
  const other = source.repositoryId !== scope.repositoryId
  const query = useQuery({
    ...versionOptions({
      subject: scope.subject,
      ownerId: source.ownerId,
      repositoryId: source.repositoryId,
    }),
    enabled: other,
  })
  const sourceView = other ? (query.isSuccess ? query.data : undefined) : view
  const [headName, setHeadName] = useState('')
  const [title, setTitle] = useState('')
  const [draft, setDraft] = useState(false)
  const [body, setBody] = useState('')
  const choices =
    sourceView?.branches
      .filter(hasBranchHead)
      .filter((item) => other || item.name !== baseBranch.name) ?? []
  const head = choices.find((item) => item.name === headName) ?? choices[0]
  const canPropose = other ? Boolean(sourceView?.canFork) : view.canWrite
  return (
    <article className="grid gap-3 ui-panel">
      <h3 className="font-semibold">{m.pull_requests_nav()}</h3>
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
          Base: {baseBranch.name} · {baseBranch.headCommitId.slice(0, 8)}
        </p>
        <label className="grid gap-1 text-sm">
          Head repository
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
          Head branch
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
          Pull request title
          <Input
            required
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm">
          Description
          <Textarea maxLength={2048} value={body} onChange={(e) => setBody(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={draft} onCheckedChange={(checked) => setDraft(checked === true)} />
          Draft pull request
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
          Create pull request
        </Button>
      </form>
      {!view.pulls.length && (
        <p className="text-sm text-muted-foreground">{m.no_readable_pull_requests()}</p>
      )}
      {view.pulls.map(
        ({ request, changes, mergeable, currentBaseCommitId, currentHeadCommitId }) => (
          <details
            id={'pull-' + request.number}
            open={selectedPull === request.number ? true : undefined}
            className="ui-panel"
            key={request.id}
          >
            <summary className="cursor-pointer font-medium">
              #{request.number} {request.title} · {request.state}
              {request.draft ? ' · draft' : ''}
            </summary>
            <div className="mt-3 grid gap-2">
              <p className="break-words text-sm">
                {request.head.name} → {request.base.name} · {request.authorId}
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
                      Merge pull request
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
                      Close pull request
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
  branch: import('../../../../contexts/repository/contracts/client.ts').CommittedBranch
  busy: boolean
  send: (intent: Intent) => void
}) {
  const query = useQuery(versionOptions({ ...upstream, subject: scope.subject }))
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
            !source?.canFork ||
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
  const [title, setTitle] = useState(request.title)
  const [body, setBody] = useState(request.body ?? '')
  const [draft, setDraft] = useState(Boolean(request.draft))
  const [reviewBody, setReviewBody] = useState('')
  const [verdict, setVerdict] = useState<'approved' | 'changes-requested' | 'commented'>('approved')
  const [comment, setComment] = useState('')
  const [resource, setResource] = useState('')
  return (
    <div className="grid gap-3">
      <h4 className="font-medium">Reviews</h4>
      <ul className="grid gap-1 text-sm">
        {(request.requestedReviewers ?? []).map((reviewerId) => (
          <li key={reviewerId}>
            {reviewerId} · requested{' '}
            {view.canWrite && request.state === 'open' && (
              <Button
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={() => send({ action: 'remove-review-request', ...ref, reviewerId })}
              >
                Remove request
              </Button>
            )}
          </li>
        ))}
        {(request.reviews ?? []).map((review) => (
          <li key={review.id} className="ui-panel">
            <p>
              {review.actorId} · {review.verdict}
              {review.dismissedAt !== undefined ? ' · dismissed' : ''} ·{' '}
              {review.headCommitId.slice(0, 8)}
            </p>
            <p className="whitespace-pre-wrap">{review.body}</p>
            {view.canManage && request.state === 'open' && review.dismissedAt === undefined && (
              <Button
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => send({ action: 'dismiss-review', ...ref, reviewId: review.id })}
              >
                Dismiss review
              </Button>
            )}
          </li>
        ))}
      </ul>
      {(request.comments ?? []).map((c) => (
        <div key={c.id} className="ui-panel text-sm">
          <p>
            {c.actorId}
            {c.resourceId ? ' · ' + c.resourceId + ' @ ' + c.headCommitId?.slice(0, 8) : ''}
          </p>
          <p className="whitespace-pre-wrap">{c.body}</p>
        </div>
      ))}
      {view.canWrite && request.state === 'open' && (
        <>
          <details>
            <summary>Edit pull request</summary>
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                send({ action: 'update-pull', ...ref, title, body, draft })
              }}
            >
              <Input
                aria-label="Edit pull request title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Textarea
                aria-label="Edit pull request description"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={draft}
                  onCheckedChange={(checked) => setDraft(checked === true)}
                />
                Draft
              </label>
              <Button size="sm" variant="default" disabled={disabled}>
                Save pull request
              </Button>
            </form>
          </details>
          <NameForm
            label="Reviewer account ID"
            button="Request review"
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
              Review decision
              <NativeSelect
                className="w-full max-w-full"
                value={verdict}
                onChange={(e) => setVerdict(e.target.value as typeof verdict)}
              >
                <NativeSelectOption value="approved" disabled={scope.subject === request.authorId}>
                  Approve
                </NativeSelectOption>
                <NativeSelectOption
                  value="changes-requested"
                  disabled={scope.subject === request.authorId}
                >
                  Request changes
                </NativeSelectOption>
                <NativeSelectOption value="commented">Comment</NativeSelectOption>
              </NativeSelect>
            </label>
            <Textarea
              aria-label="Review body"
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
            />
            <Button
              size="sm"
              variant="default"
              disabled={disabled || (scope.subject === request.authorId && verdict !== 'commented')}
            >
              Submit review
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
              aria-label="Changed document ID (optional)"
              value={resource}
              onChange={(e) => setResource(e.target.value)}
            />
            <Textarea
              aria-label="Pull request comment"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <Button size="sm" variant="default" disabled={disabled || !comment.trim()}>
              Add comment
            </Button>
          </form>
        </>
      )}
      {view.canWrite &&
        request.state === 'open' &&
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
            Update source branch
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
            {request.state === 'closed' ? 'Reopen pull request' : 'Refresh proposal HEADs'}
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
    <details className="ui-panel">
      <summary className="cursor-pointer font-medium">Repository metadata</summary>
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
        <p className="text-sm">Template: {metadata.isTemplate ? 'enabled' : 'disabled'}</p>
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
                Topics (comma separated)
                <Input value={topics} onChange={(e) => setTopics(e.target.value)} />
              </label>
              <Button size="sm" variant="default" className="w-fit" disabled={busy}>
                Save topics
              </Button>
            </form>
            <form
              className="grid gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                send({
                  action: 'set-properties',
                  properties: rows,
                  expectedVersion: metadata.version,
                })
              }}
            >
              <label className="grid gap-1 text-sm">
                Custom properties (name=value, one per line)
                <Textarea value={properties} onChange={(e) => setProperties(e.target.value)} />
              </label>
              <Button
                size="sm"
                variant="default"
                className="w-fit"
                disabled={busy || rows.some((p) => !p.name.trim() || !p.value.trim())}
              >
                Save properties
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
              {metadata.isTemplate ? 'Disable template' : 'Enable template'}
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
                  New repository name
                  <Input required value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <Button
                  size="sm"
                  variant="default"
                  disabled={busy || !name.trim()}
                  className="w-fit"
                >
                  Use this template
                </Button>
                <p className="text-xs text-muted-foreground">
                  Copies only the default branch data into an independent root commit, not issues,
                  members or prior history.
                </p>
              </form>
            )}
          </>
        )}
        {created}
      </div>
    </details>
  )
}
