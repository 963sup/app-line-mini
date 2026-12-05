import { failureText } from '../../../integrations/http/failure-text'
import { useMutation, useQuery, useQueryClient, queryOptions } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Input } from '../../../shadcn/components/ui/input'
import { Button } from '../../../shadcn/components/ui/button'
import { run as read } from '../adapters/in/read-milestones.functions'
import { run as write } from '../adapters/in/manage-milestones.functions'
import type { MilestoneWrite } from '../application/ports/out/manage-milestones'
import type { Milestone } from '../application/ports/out/read-milestones'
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
      await client.invalidateQueries({ queryKey: milestoneKey(scope) })
    },
  })
  if (query.isPending) return <p role="status">載入里程碑…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  const current = query.data.find((m) => m.assigned)
  return (
    <section aria-label={issueId ? 'Issue 里程碑' : '儲存庫里程碑'} className="grid gap-3">
      <h2>{issueId ? '里程碑' : 'Milestones'}</h2>
      {issueId ? (
        canWrite ? (
          <label>
            所屬里程碑
            <select
              value={current?.id ?? ''}
              disabled={save.isPending}
              onChange={(event) => {
                const id = event.target.value
                if (id)
                  save.mutate({ action: 'assign', id, issueId, previousId: current?.id ?? null })
                else if (current) save.mutate({ action: 'unassign', id: current.id, issueId })
              }}
            >
              <option value="">未指派</option>
              {query.data.map((m) => (
                <option key={m.id} value={m.id}>
                  #{m.number} {m.title}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p>{current?.title ?? '未指派'}</p>
        )
      ) : (
        <>
          {canWrite && <Button onClick={() => setFormId(crypto.randomUUID())}>新增里程碑</Button>}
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
          {!query.data.length && <p>尚無里程碑。</p>}
          {query.data.map((m) => (
            <article key={m.id} className="grid gap-2 border-b py-2">
              <h3>
                #{m.number} {m.title}
              </h3>
              <p>
                {m.state === 'open' ? '開啟' : '已關閉'}
                {m.dueOn && ' · ' + m.dueOn}
              </p>
              {m.description && <p>{m.description}</p>}
              {canWrite && (
                <div className="flex gap-2">
                  <Button onClick={() => setFormId(m.id)}>編輯 {m.title}</Button>
                  <Button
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
                        disabled={save.isPending}
                        onClick={() =>
                          save.mutate({ action: 'delete', id: m.id, version: m.version })
                        }
                      >
                        確認刪除 {m.title}
                      </Button>
                      <Button onClick={() => setConfirm(null)}>取消</Button>
                    </>
                  ) : (
                    <Button onClick={() => setConfirm(m.id)}>刪除 {m.title}</Button>
                  )}
                </div>
              )}
            </article>
          ))}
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
    <form onSubmit={submit} className="grid max-w-md gap-2">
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
      <Button type="submit" disabled={pending}>
        儲存里程碑
      </Button>
      <Button type="button" onClick={cancel}>
        取消
      </Button>
    </form>
  )
}
