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
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { failureText } from '@/app/feedback/failure-text'
import {
  compareCommits,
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
              commits: 'Commits',
              pulls: 'Pull requests',
              fork: 'Fork repository',
            }[presentation.section ?? 'workspace']
          }
        </h2>
        <p role="status">載入版本控制…</p>
      </section>
    )
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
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

/** Versioned data is an independent content surface, not a second latest File/Wiki state. */
function VersionWorkspace({
  scope,
  view,
  renderRepository,
  section = 'workspace',
  selectedBranch,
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
  const mutation = useMutation({
    mutationFn: (data: VersionCommand) => manageVersionControl({ data }),
    onSuccess: async (result) => {
      if (result.status === 'ok') {
        setLastInput(undefined)
        setMessage('已提交')
        if (result.repositoryId) {
          setForkId(result.repositoryId)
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
    onError: () => setMessage('結果尚未確認，請用原請求識別重試。'),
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
    commits: 'Commits',
    pulls: 'Pull requests',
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
          className="w-fit"
          disabled={mutation.isPending}
          onClick={() => mutation.mutate(lastInput)}
        >
          重試原請求
        </Button>
      )}
    </>
  )

  if (!branch || !head)
    return (
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">{heading}</h2>
        <div className="grid gap-3 rounded-lg border p-4">
          <p className="text-sm text-muted-foreground">
            尚未初始化版本化資料。建立空的 main 分支後，即可提交、建立分支及提出 Pull Request；既有
            Files 與 Wiki 不受影響。
          </p>
          {view.canWrite && (
            <Button
              className="w-fit"
              disabled={busy}
              onClick={() => send({ action: 'initialize' })}
            >
              Initialize version control
            </Button>
          )}
          {status}
        </div>
      </section>
    )
  const history = branchHistory(head, view.commits)
  return (
    <section className="grid min-w-0 gap-4">
      <header className="grid gap-1">
        <h2 className="text-lg font-semibold">{heading}</h2>
        {isContent && (
          <p className="text-xs text-muted-foreground">
            此區依 Branch 顯示已提交的資料文件；既有 Files、Wiki 與 Issues 不隨分支切換。
          </p>
        )}
        {view.upstream && (
          <p className="text-sm">
            Fork of{' '}
            {renderRepository(view.upstream.ownerId, view.upstream.repositoryId, 'upstream')}
          </p>
        )}
      </header>
      <div className="flex min-w-0 flex-wrap items-center gap-3" aria-label="Version navigation">
        <label className="flex min-w-0 items-center gap-2 text-sm">
          <GitBranch className="size-4 shrink-0" aria-hidden="true" />
          <span className="sr-only">Branch</span>
          <select
            aria-label="Branch"
            className="max-w-48 rounded-md border bg-background p-2"
            value={branch.name}
            onChange={(e) =>
              onBranchChange ? onBranchChange(e.target.value) : setSelected(e.target.value)
            }
          >
            {view.branches.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
                {item.name === view.defaultBranch ? ' (default)' : ''}
              </option>
            ))}
          </select>
        </label>
        {renderNavigation ? (
          renderNavigation(branch.name, view.branches.length, history.length)
        ) : (
          <span className="text-sm">
            {view.branches.length} branches · {history.length} commits
          </span>
        )}
        <span className="break-all text-xs text-muted-foreground">HEAD {head.id.slice(0, 8)}</span>
        {section === 'content' && view.canWrite && (
          <Dialog key={branch.name + ':' + head.id}>
            <DialogTrigger
              render={<Button className="ml-auto" disabled={busy} variant="outline" size="sm" />}
            >
              <Plus aria-hidden="true" /> Add data
            </DialogTrigger>
            <DialogContent className="max-h-[85dvh] overflow-y-auto">
              <DialogTitle>Commit data</DialogTitle>
              <DialogDescription>新增、修改或移除此分支的資料文件。</DialogDescription>
              <DataEditor branch={branch.name} head={head} disabled={busy} send={send} />
              {status}
            </DialogContent>
          </Dialog>
        )}
      </div>
      {status}
      {isContent && (
        <article aria-label="Data files" className="grid min-w-0 overflow-hidden rounded-lg border">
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
            <p className="p-4 text-sm text-muted-foreground">此版本沒有資料文件。</p>
          )}
          {full && view.canWrite && (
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
        <article aria-label="Branches" className="grid gap-3 rounded-lg border p-3">
          {full && <h3 className="font-semibold">Branches</h3>}
          <ul className="divide-y">
            {view.branches.map((item) => (
              <li key={item.name} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <GitBranch className="size-4 text-muted-foreground" aria-hidden="true" />
                <strong className="break-all">{item.name}</strong>
                {item.name === view.defaultBranch && (
                  <span className="rounded-full border px-2 text-xs">default</span>
                )}
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {item.headCommitId.slice(0, 8)}
                </span>
              </li>
            ))}
          </ul>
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
        <article aria-label="Forks" className="grid gap-3 rounded-lg border p-3">
          <h3 className="font-semibold">Forks</h3>
          <p className="text-xs text-muted-foreground">
            Fork 會複製目前分支的已提交資料與歷史至自己的私人庫。最多檢查 32 個候選衍生庫。
          </p>
          {view.forks.map((fork) => (
            <div key={fork.repositoryId}>
              {renderRepository(fork.ownerId, fork.repositoryId, fork.name)}
            </div>
          ))}
          {forkId && view.forks.some((fork) => fork.repositoryId === forkId) && (
            <div>{renderRepository(scope.subject, forkId, 'Open new fork')}</div>
          )}
          {view.canFork ? (
            <NameForm
              label="Fork repository name"
              button="Fork"
              disabled={busy}
              onSubmit={(name) =>
                send({ action: 'fork', name, branch: branch.name, expectedHeadCommitId: head.id })
              }
            />
          ) : (
            <p className="text-sm text-muted-foreground">目前沒有建立衍生庫的資格。</p>
          )}
        </article>
      )}
      {(full || section === 'commits') && (
        <CommitHistory key={branch.name + ':' + head.id} head={head} commits={view.commits} />
      )}
      {(full || section === 'pulls') && (
        <PullRequests scope={scope} view={view} baseBranch={branch} disabled={busy} send={send} />
      )}
    </section>
  )
}

type Commit = VersionView['commits'][number]
type Change = NonNullable<ReturnType<typeof compareCommits>>[number]

/** Reuse the source's pure diff function on already authorized immutable snapshots. */
function Changes({ changes }: { changes: readonly Change[] }) {
  if (!changes.length) return <p className="text-sm text-muted-foreground">沒有資料差異。</p>
  return (
    <ul className="grid gap-2">
      {changes.map((change) => {
        const before = 'before' in change ? change.before : undefined
        const after = 'after' in change ? change.after : undefined
        return (
          <li
            key={(before ?? after)!.kind + ':' + (before ?? after)!.resourceId}
            className="min-w-0 rounded border p-2"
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
  head: Commit
  disabled: boolean
  send: (intent: Intent) => void
}) {
  const [resourceId, setResourceId] = useState('')
  const [content, setContent] = useState('')
  const [message, setMessage] = useState('')
  const existing = head.snapshot.find((entry) => entry.resourceId === resourceId)
  function select(id: string) {
    setResourceId(id)
    const entry = head.snapshot.find((item) => item.resourceId === id)
    setContent(entry?.kind === 'data' ? entry.content : '')
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    send({ action: 'push', branch, expectedHeadCommitId: head.id, resourceId, content, message })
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
      {head.snapshot.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {head.snapshot.map((entry) => (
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
        <Button type="submit" disabled={disabled || !message.trim()}>
          Commit &amp; push
        </Button>
        {existing && (
          <Button
            type="button"
            variant="outline"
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
      <Button className="w-fit" type="submit" disabled={disabled || !name.trim()}>
        {button}
      </Button>
    </form>
  )
}

/** Read only the selected branch's retained ancestry. */
function branchHistory(head: Commit, commits: Commit[]) {
  const byId = new Map(commits.map((commit) => [commit.id, commit]))
  const history: Commit[] = []
  let cursor: Commit | undefined = head
  const seen = new Set<string>()
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id)
    history.push(cursor)
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined
  }
  return history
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
    <article className="grid gap-3 rounded-lg border p-3">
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
        <select
          className="rounded-md border bg-background p-2"
          value={baseId}
          onChange={(e) => setBaseId(e.target.value)}
        >
          {commits.map((item) => (
            <option key={item.id} value={item.id}>
              {item.message} · {item.id.slice(0, 8)}
            </option>
          ))}
        </select>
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
}: {
  scope: VersionScope
  view: VersionView
  baseBranch: VersionView['branches'][number]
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
  const choices =
    sourceView?.branches.filter((item) => other || item.name !== baseBranch.name) ?? []
  const head = choices.find((item) => item.name === headName) ?? choices[0]
  const canPropose = other ? Boolean(sourceView?.canFork) : view.canWrite
  return (
    <article className="grid gap-3 rounded-lg border p-3">
      <h3 className="font-semibold">Pull requests</h3>
      <form
        className="grid gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!head) return
          send({
            action: 'create-pull',
            title,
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
          <select
            className="rounded-md border bg-background p-2"
            value={source.repositoryId}
            onChange={(e) => {
              setSourceId(e.target.value)
              setHeadName('')
            }}
          >
            {sources.map((item) => (
              <option key={item.repositoryId} value={item.repositoryId}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        {other && query.isPending && <p role="status">載入來源分支…</p>}
        {other && query.isError && <p role="alert">{failureText(query.error)}</p>}
        <label className="grid gap-1 text-sm">
          Head branch
          <select
            className="rounded-md border bg-background p-2"
            value={head?.name ?? ''}
            onChange={(e) => setHeadName(e.target.value)}
          >
            {choices.length === 0 && <option value="">無可用分支</option>}
            {choices.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name} · {item.headCommitId.slice(0, 8)}
              </option>
            ))}
          </select>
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
        <Button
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
        <p className="text-sm text-muted-foreground">尚無可讀 Pull Request。</p>
      )}
      {view.pulls.map(({ request, changes, mergeable }) => (
        <details className="rounded border p-3" key={request.id}>
          <summary className="cursor-pointer font-medium">
            #{request.number} {request.title} · {request.state}
          </summary>
          <div className="mt-3 grid gap-2">
            <p className="break-words text-sm">
              {request.head.name} → {request.base.name} · {request.authorId}
            </p>
            <Changes changes={changes} />
            {request.state === 'open' && view.canWrite && (
              <>
                {!mergeable && (
                  <p className="text-sm text-muted-foreground">
                    目前不能快轉合併；若 HEAD 已改變，請重新提出。
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={disabled || !mergeable}
                    onClick={() => send({ action: 'merge-pull', number: request.number })}
                  >
                    Merge pull request
                  </Button>
                  <Button
                    variant="outline"
                    disabled={disabled}
                    onClick={() => send({ action: 'close-pull', number: request.number })}
                  >
                    Close pull request
                  </Button>
                </div>
              </>
            )}
          </div>
        </details>
      ))}
    </article>
  )
}
