import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { repositoryKeys } from '../query-keys'
import { failureText } from '@/app/feedback/failure-text'
import { useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Input } from '../../../../shadcn/components/ui/input'
import { Button } from '../../../../shadcn/components/ui/button'
import { run as read } from '../../../../routes/functions/repository/milestone/read-milestones.functions'
import { run as write } from '../../../../routes/functions/repository/milestone/manage-milestones.functions'
import type { MilestoneWrite } from '../../../../contexts/repository/contracts/client.ts'
import type { Milestone } from '../../../../contexts/repository/contracts/client.ts'
type Scope = { subject: string; repositoryId: string }
const milestoneKey = ({ subject, repositoryId }: Scope) =>
  ['repository.milestones', subject, repositoryId] as const
function milestoneOptions(scope: Scope, issueId?: string) {
  return queryOptions({
    queryKey: [...milestoneKey(scope), issueId ?? null],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, issueId }, signal })
      if (result.status !== 'ok') throw result
      return result.milestones
    },
  })
}
export function RepositoryMilestones({
  scope,
  issueId,
  canWrite,
}: {
  scope: Scope
  issueId?: string
  canWrite: boolean
}) {
  const query = useQuery(milestoneOptions(scope, issueId))
  const [state, setState] = useState<'open' | 'closed'>('open')
  const [formId, setFormId] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: async (intent: MilestoneWrite) => {
      const result = await write({ data: { ...scope, ...intent } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setFormId(null)
      setConfirm(null)
      await Promise.all([
        client.invalidateQueries({ queryKey: milestoneKey(scope) }),
        client.invalidateQueries({ queryKey: repositoryKeys.issueActor(scope.subject) }),
      ])
    },
  })
  if (query.isPending) return <p role="status">載入里程碑…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const current = query.data.find((m) => m.assigned)
  const open = query.data.filter((m) => m.state === 'open')
  const shown = state === 'open' ? open : query.data.filter((m) => m.state === 'closed')
  return (
    <section aria-label={issueId ? 'Issue 里程碑' : '儲存庫里程碑'} className="grid gap-3">
      <h2 className="text-lg font-semibold">{issueId ? '里程碑' : 'Milestones'}</h2>
      {issueId ? (
        canWrite ? (
          <label>
            所屬里程碑
            <NativeSelect
              value={current?.id ?? ''}
              disabled={save.isPending}
              onChange={(event) => {
                const id = event.target.value
                if (id)
                  save.mutate({ action: 'assign', id, issueId, previousId: current?.id ?? null })
                else if (current) save.mutate({ action: 'unassign', id: current.id, issueId })
              }}
            >
              <NativeSelectOption value="">未指派</NativeSelectOption>
              {query.data.map((m) => (
                <NativeSelectOption key={m.id} value={m.id}>
                  #{m.number} {m.title}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        ) : (
          <p>{current?.title ?? '未指派'}</p>
        )
      ) : (
        <>
          {canWrite && (
            <Button
              size="sm"
              variant="outline"
              className="w-fit"
              onClick={() => setFormId(crypto.randomUUID())}
            >
              新增里程碑
            </Button>
          )}
          {canWrite && formId && (
            <MilestoneForm
              key={formId}
              id={formId}
              current={query.data.find((m) => m.id === formId)}
              save={save.mutate}
              pending={save.isPending}
              cancel={() => setFormId(null)}
            />
          )}
          <div
            className="flex flex-wrap gap-1 resource-list-toolbar"
            role="group"
            aria-label="里程碑狀態"
          >
            <Button
              size="sm"
              variant={state === 'open' ? 'default' : 'outline'}
              type="button"
              aria-pressed={state === 'open'}
              onClick={() => setState('open')}
            >
              開啟 · {open.length}
            </Button>
            <Button
              size="sm"
              variant={state === 'closed' ? 'default' : 'outline'}
              type="button"
              aria-pressed={state === 'closed'}
              onClick={() => setState('closed')}
            >
              已關閉 · {query.data.length - open.length}
            </Button>
          </div>
          {!shown.length && (
            <p className="py-3 text-sm text-muted-foreground">
              {state === 'open' ? '尚無開啟的里程碑。' : '尚無已關閉的里程碑。'}
            </p>
          )}
          {shown.length > 0 && (
            <div className="resource-list">
              {shown.map((m) => (
                <article key={m.id} className="grid gap-2 resource-list-row">
                  <h3>
                    #{m.number} {m.title}
                  </h3>
                  <p>
                    {m.state === 'open' ? '開啟' : '已關閉'}
                    {m.dueOn && ' · ' + m.dueOn}
                  </p>
                  {m.description && <p>{m.description}</p>}
                  {canWrite && (
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setFormId(m.id)}>
                        編輯 {m.title}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={save.isPending}
                        onClick={() =>
                          save.mutate({
                            id: m.id,
                            version: m.version,
                            action: m.state === 'open' ? 'close' : 'reopen',
                          })
                        }
                      >
                        {m.state === 'open' ? '關閉' : '重開'} {m.title}
                      </Button>
                      {confirm === m.id ? (
                        <>
                          <Button
                            size="sm"
                            variant="destructive"
                            disabled={save.isPending}
                            onClick={() =>
                              save.mutate({ action: 'delete', id: m.id, version: m.version })
                            }
                          >
                            確認刪除 {m.title}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setConfirm(null)}>
                            取消
                          </Button>
                        </>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setConfirm(m.id)}>
                          刪除 {m.title}
                        </Button>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </section>
  )
}
function MilestoneForm({
  id,
  current,
  save,
  pending,
  cancel,
}: {
  id: string
  current?: Milestone
  save: (intent: MilestoneWrite) => void
  pending: boolean
  cancel: () => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    save({
      id,
      action: current ? 'edit' : 'create',
      version: current?.version ?? 0,
      title: String(data.get('title')),
      description: String(data.get('description')),
      dueOn: String(data.get('date')) || null,
    })
  }
  return (
    <form onSubmit={submit} className="grid max-w-md gap-2 ui-panel">
      <label>
        里程碑名稱
        <Input name="title" required maxLength={256} defaultValue={current?.title} />
      </label>
      <label>
        期限
        <Input type="date" name="date" defaultValue={current?.dueOn ?? ''} />
      </label>
      <label>
        描述
        <Input name="description" maxLength={2048} defaultValue={current?.description} />
      </label>
      <Button size="sm" variant="default" type="submit" disabled={pending}>
        儲存里程碑
      </Button>
      <Button size="sm" variant="outline" type="button" onClick={cancel}>
        取消
      </Button>
    </form>
  )
}
