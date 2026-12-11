import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Code, Plus } from 'lucide-react'
import { Badge } from '@/shadcn/components/ui/badge'
import { Button } from '@/shadcn/components/ui/button'
import { Checkbox } from '@/shadcn/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shadcn/components/ui/dialog'
import { Input } from '@/shadcn/components/ui/input'
import { Textarea } from '@/shadcn/components/ui/textarea'
import { failureText } from '@/app/feedback/failure-text'
import type {
  Gist,
  GistCommand,
} from '../../../../contexts/account/contracts/operations/gists/gists.input'
import { run } from '../../../../routes/functions/account/gists/gists.functions'
import { contract } from '../../../../contexts/account/contracts/operations/gists/gists.contract'

type GistAction = GistCommand['action']

export function Gists({
  subject,
  owner,
  selectedId,
  renderProfile,
  renderGistLink,
  renderAll,
  onSelect,
  operation,
}: {
  subject: string
  owner: string
  selectedId?: string
  renderProfile: (owner: string, name: string) => ReactNode
  renderGistLink: (gist: Gist) => ReactNode
  renderAll: () => ReactNode
  onSelect: (id?: string) => void
  operation?: GistAction
}) {
  const queryKey = ['account.gists', subject, owner] as const
  const client = useQueryClient()
  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const result = await run({ data: { action: 'list', owner } })
      if (result.status !== 'ok' || !('gists' in result)) throw result
      return result
    },
  })
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState<Gist | 'create' | null>(null)
  const [remove, setRemove] = useState<Gist | null>(null)
  const change = useMutation({
    mutationFn: async (command: Exclude<GistCommand, { action: 'list' }>) => {
      const result = await run({ data: command })
      if (result.status !== 'ok' || !('id' in result)) throw result
      return { id: result.id, deleted: command.action === 'delete' }
    },
    onSuccess: async ({ id, deleted }) => {
      await client.invalidateQueries({ queryKey })
      setEditor(null)
      setRemove(null)
      onSelect(deleted ? undefined : id)
    },
  })
  const current = query.data
  const selected = selectedId ? current?.gists.find(({ id }) => id === selectedId) : undefined
  const needle = search.trim().toLowerCase()
  const filtered =
    current?.gists.filter(({ title, filename }) =>
      [title, filename].some((text) => text.toLowerCase().includes(needle)),
    ) ?? []
  const owns = subject === owner
  return (
    <div className="grid min-w-0 gap-4">
      {query.isPending && <p role="status">載入 Gists…</p>}
      {query.isError && <p role="alert">{failureText(query.error)}</p>}
      {current && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div className="flex min-w-0 items-center gap-3">
              <Code aria-hidden="true" className="size-5 shrink-0" />
              {renderProfile(owner, current.name)}
              <Badge variant="secondary">{current.gists.length} Gists</Badge>
            </div>
            {owns && (!operation || operation === 'create') && (
              <Button
                onClick={() => {
                  change.reset()
                  setEditor('create')
                }}
              >
                <Plus aria-hidden="true" />
                Create a gist
              </Button>
            )}
          </div>
          {selectedId ? (
            <>
              {renderAll()}
              {selected ? (
                <article className="grid min-w-0 gap-3 rounded-lg border p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="min-w-0 wrap-anywhere font-semibold">{selected.title}</h2>
                    <Badge variant="outline">{selected.public ? '公開' : '私人'}</Badge>
                  </div>
                  <p className="wrap-anywhere text-sm text-muted-foreground">{selected.filename}</p>
                  <pre className="max-w-full overflow-auto rounded-md bg-muted p-3 text-sm">
                    <code>{selected.content}</code>
                  </pre>
                  {owns && (!operation || operation === 'edit' || operation === 'delete') && (
                    <div className="flex flex-wrap gap-2">
                      {(!operation || operation === 'edit') && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            change.reset()
                            setEditor(selected)
                          }}
                        >
                          編輯
                        </Button>
                      )}
                      {(!operation || operation === 'delete') && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            change.reset()
                            setRemove(selected)
                          }}
                        >
                          刪除
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              ) : (
                <p role="status">找不到可查看的 Gist。</p>
              )}
            </>
          ) : (
            <>
              <Input
                type="search"
                aria-label="搜尋 Gists"
                placeholder="搜尋名稱或檔名"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {filtered.length ? (
                <ul className="resource-list">
                  {filtered.map((gist) => (
                    <li className="resource-list-row grid gap-1" key={gist.id}>
                      <div className="flex flex-wrap items-center gap-2">
                        {renderGistLink(gist)}
                        <Badge variant="outline">{gist.public ? '公開' : '私人'}</Badge>
                      </div>
                      <p className="wrap-anywhere text-sm text-muted-foreground">{gist.filename}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="resource-list-empty">
                  {needle ? '沒有符合搜尋的 Gists。' : '目前沒有 Gists。'}
                </p>
              )}
            </>
          )}
        </>
      )}
      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open && !change.isPending) setEditor(null)
        }}
      >
        {editor && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editor === 'create' ? 'Create a gist' : '編輯 Gist'}</DialogTitle>
            </DialogHeader>
            <form
              className="grid gap-3"
              onSubmit={(event) => {
                event.preventDefault()
                const fields = new FormData(event.currentTarget)
                const values = {
                  title: String(fields.get('title') ?? ''),
                  filename: String(fields.get('filename') ?? ''),
                  content: String(fields.get('content') ?? ''),
                  public: fields.has('public'),
                }
                change.mutate(
                  editor === 'create'
                    ? { action: 'create', subject, ...values }
                    : {
                        action: 'edit',
                        subject,
                        id: editor.id,
                        revision: editor.revision,
                        ...values,
                      },
                )
              }}
            >
              <label className="grid gap-1 text-sm">
                名稱
                <Input
                  name="title"
                  required
                  maxLength={120}
                  defaultValue={editor === 'create' ? '' : editor.title}
                />
              </label>
              <label className="grid gap-1 text-sm">
                檔名
                <Input
                  name="filename"
                  required
                  maxLength={120}
                  defaultValue={editor === 'create' ? '' : editor.filename}
                />
              </label>
              <label className="grid gap-1 text-sm">
                內容
                <Textarea
                  name="content"
                  required
                  maxLength={12_000}
                  rows={8}
                  defaultValue={editor === 'create' ? '' : editor.content}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox name="public" defaultChecked={editor !== 'create' && editor.public} />
                公開給已登入的使用者
              </label>
              {change.isError && <p role="alert">{failureText(change.error)}</p>}
              <DialogFooter>
                <Button type="submit" disabled={change.isPending}>
                  儲存 Gist
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
      <Dialog
        open={remove !== null}
        onOpenChange={(open) => {
          if (!open && !change.isPending) setRemove(null)
        }}
      >
        {remove && (
          <DialogContent>
            <DialogHeader>
              <DialogTitle>刪除 Gist</DialogTitle>
            </DialogHeader>
            <p className="wrap-anywhere">{remove.title}</p>
            {change.isError && <p role="alert">{failureText(change.error)}</p>}
            <DialogFooter>
              <Button
                variant="destructive"
                disabled={change.isPending}
                onClick={() =>
                  change.mutate({
                    action: 'delete',
                    subject,
                    id: remove.id,
                    revision: remove.revision,
                  })
                }
              >
                確認刪除
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}

const operationLabels = {
  list: '查閱',
  create: '建立',
  edit: '更新',
  delete: '刪除',
} satisfies Record<GistAction, string>

/** Reuses the owner Feature while exposing one named Playground operation at a time. */
export function GistOperations({ subject }: { subject: string }) {
  const [operation, setOperation] = useState<GistAction>()
  const [id, setId] = useState<string>()
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-1" role="group" aria-label="Gist 操作">
        {(['list', 'create', 'edit', 'delete'] as const).map((action) => (
          <Button
            key={action}
            variant="outline"
            aria-pressed={operation === action}
            data-operation-id={contract.actions[action].operationId}
            onClick={() => {
              setId(undefined)
              setOperation(action)
            }}
          >
            {operationLabels[action]}
          </Button>
        ))}
      </div>
      {operation && (
        <Gists
          key={operation}
          subject={subject}
          owner={subject}
          operation={operation}
          selectedId={id}
          onSelect={setId}
          renderProfile={(_, name) => name}
          renderGistLink={(gist) => (
            <Button variant="link" onClick={() => setId(gist.id)}>
              {gist.title}
            </Button>
          )}
          renderAll={() => (
            <Button variant="outline" onClick={() => setId(undefined)}>
              全部 Gist
            </Button>
          )}
        />
      )}
    </div>
  )
}
