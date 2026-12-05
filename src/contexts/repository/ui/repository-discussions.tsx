import { failureText } from '../../../integrations/http/failure-text'
import { useRef, type FormEvent, type ReactNode } from 'react'
import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RepositoryLabels } from './repository-labels'
import { Button } from '../../../shadcn/components/ui/button'
import { Input } from '../../../shadcn/components/ui/input'
import { run as read } from '../adapters/in/read-discussions.functions'
import { run as write } from '../adapters/in/manage-discussions.functions'
import type { DiscussionCommand } from '../application/ports/out/manage-discussions'
type Scope = { subject: string; repositoryId: string }
const discussionKey = ({ subject, repositoryId }: Scope) =>
  ['repository.discussions', subject, repositoryId] as const
function discussionOptions(scope: Scope, number?: number) {
  return queryOptions({
    queryKey: [...discussionKey(scope), number ?? null],
    queryFn: async ({ signal }) => {
      const result = await read({ data: { ...scope, number }, signal })
      if (result.status === 'not-found') return null
      if (result.status !== 'ok') throw result
      return result
    },
  })
}
export function RepositoryDiscussions({
  scope,
  number,
  canManage,
  archived,
  renderThread,
}: {
  scope: Scope
  number?: number
  canManage: boolean
  archived: boolean
  renderThread?: (number: number, title: string) => ReactNode
}) {
  const query = useQuery(discussionOptions(scope, number)),
    cache = useQueryClient()
  const last = useRef<{ payload: string; id: string } | null>(null)
  const save = useMutation({
    mutationFn: async (command: DiscussionCommand) => {
      const result = await write({ data: { ...scope, ...command } })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => cache.invalidateQueries({ queryKey: discussionKey(scope) }),
  })
  function submit(
    event: FormEvent<HTMLFormElement>,
    intent: (form: FormData, id: string) => DiscussionCommand,
  ) {
    event.preventDefault()
    const form = event.currentTarget,
      data = new FormData(form),
      payload = JSON.stringify([scope, number, [...data]])
    if (last.current?.payload !== payload) last.current = { payload, id: crypto.randomUUID() }
    save.mutate(intent(data, last.current.id), {
      onSuccess: () => {
        form.reset()
        const panel = form.closest('details')
        if (panel) panel.open = false
        last.current = null
      },
    })
  }
  if (query.isPending) return <p role="status">載入討論…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>重試</Button>
      </p>
    )
  if (!query.data) return <p>找不到可讀的討論。</p>
  const detail = query.data.detail
  return (
    <section className="grid gap-4" aria-label="儲存庫討論">
      {detail ? (
        <>
          <h2>
            #{detail.number} {detail.title}
          </h2>
          <p className="whitespace-pre-wrap">{detail.body}</p>
          <RepositoryLabels
            scope={scope}
            target={{ kind: 'discussion', id: detail.id }}
            canWrite={canManage && !archived}
          />
          <p>{detail.closed ? '已關閉' : '開啟中'}</p>
          {canManage && !archived && (
            <Button
              disabled={save.isPending}
              onClick={() =>
                save.mutate({
                  action: detail.closed ? 'reopen' : 'close',
                  discussionId: detail.id,
                  version: detail.version,
                })
              }
            >
              {detail.closed ? '重開討論' : '關閉討論'}
            </Button>
          )}
          <ul>
            {detail.comments.map((c) => (
              <li key={c.id} id={c.id} className="grid gap-2 border-t py-2">
                <p className="whitespace-pre-wrap">{c.body}</p>
                {detail.answerId === c.id && <strong>已採納的答案</strong>}
                {detail.question && canManage && !archived && (
                  <Button
                    disabled={save.isPending}
                    onClick={() =>
                      save.mutate(
                        detail.answerId === c.id
                          ? {
                              action: 'clear-answer',
                              discussionId: detail.id,
                              version: detail.version,
                            }
                          : {
                              action: 'answer',
                              discussionId: detail.id,
                              version: detail.version,
                              commentId: c.id,
                            },
                      )
                    }
                  >
                    {detail.answerId === c.id ? '取消採納' : '採納答案'}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {!archived && !detail.closed && (
            <form
              onSubmit={(e) =>
                submit(e, (f, id) => ({
                  action: 'comment',
                  discussionId: detail.id,
                  id,
                  body: String(f.get('comment')),
                }))
              }
            >
              <label>
                留言內容
                <textarea name="comment" required maxLength={8192} />
              </label>
              <Button type="submit" disabled={save.isPending}>
                新增留言
              </Button>
            </form>
          )}
        </>
      ) : (
        <>
          <h2>Discussions</h2>
          {canManage && !archived && (
            <details>
              <summary className="w-fit cursor-pointer rounded-md border px-3 py-2 text-sm font-medium">
                New category
              </summary>
              <form
                onSubmit={(e) =>
                  submit(e, (f, id) => ({
                    action: 'create-category',
                    id,
                    name: String(f.get('name')),
                    format: f.get('format') === 'question' ? 'question' : 'open',
                  }))
                }
              >
                <label>
                  分類名稱
                  <Input name="name" required maxLength={128} />
                </label>
                <label>
                  討論形式
                  <select name="format">
                    <option value="open">開放討論</option>
                    <option value="question">問答</option>
                  </select>
                </label>
                <Button disabled={save.isPending} type="submit">
                  建立分類
                </Button>
              </form>
            </details>
          )}
          {query.data.categories?.length ? (
            !archived && (
              <details>
                <summary className="w-fit cursor-pointer rounded-md border px-3 py-2 text-sm font-medium">
                  New discussion
                </summary>
                <form
                  className="grid max-w-lg gap-2"
                  onSubmit={(e) =>
                    submit(e, (f, id) => ({
                      action: 'start',
                      id,
                      categoryId: String(f.get('category')),
                      title: String(f.get('title')),
                      body: String(f.get('body')),
                    }))
                  }
                >
                  <label>
                    討論分類
                    <select required name="category">
                      {query.data.categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    討論標題
                    <Input name="title" required maxLength={256} />
                  </label>
                  <label>
                    討論內容
                    <textarea name="body" required maxLength={8192} />
                  </label>
                  <Button type="submit" disabled={save.isPending}>
                    發起討論
                  </Button>
                </form>
              </details>
            )
          ) : (
            <p>尚無討論分類。</p>
          )}
          {query.data.discussions?.length ? (
            <ul>
              {query.data.discussions.map((d) => (
                <li key={d.id}>{renderThread?.(d.number, d.title)}</li>
              ))}
            </ul>
          ) : (
            <p>尚無討論。</p>
          )}
        </>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
    </section>
  )
}
