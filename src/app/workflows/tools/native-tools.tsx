import { nativeToolsKey } from './query-keys'
import { conversationToolsKey } from '../../features/conversation'
import { useState, type FormEvent } from 'react'
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useRepositoryList, RepositoryEvidencePicker } from '../../features/repository'
import { failureText } from '../../feedback/failure-text'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import {
  operateNativeTools,
  type NativeToolRow,
  type NativeToolsInput,
} from '../../features/tools/native'

type Kind = NativeToolsInput['kind']
type Target = { ownerId: string; repositoryId: string; subject: string; kind: Kind }
type Write = Exclude<NativeToolsInput, { action: 'list' }>
const nouns = {
  task: '待辦',
  event: '日期行程',
  reminder: '提醒',
  announcement: '公告',
  expense: '報帳',
}

export function NativeTools({
  subject,
  kind,
  owners,
  defaultOwner,
  defaultRepository = '',
}: {
  subject: string
  kind: Kind
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  defaultRepository?: string
}) {
  const [ownerId, setOwnerId] = useState(defaultOwner)
  const [repositoryId, setRepositoryId] = useState(defaultRepository)
  const directory = useRepositoryList(subject, ownerId)
  const target = { subject, kind, ownerId, repositoryId }
  const selected = directory.data?.repositories.some((repo) => repo.id === repositoryId)
  return (
    <section aria-label="直接管理事項" className="grid gap-3">
      <h2>直接管理{nouns[kind]}</h2>
      <label>
        業務帳戶{' '}
        <select
          value={ownerId}
          onChange={(event) => {
            setOwnerId(event.target.value)
            setRepositoryId('')
          }}
        >
          {owners.map((owner) => (
            <option key={owner.id} value={owner.id}>
              {owner.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        業務儲存庫{' '}
        <select
          value={selected ? repositoryId : ''}
          onChange={(event) => setRepositoryId(event.target.value)}
        >
          <option value="">選擇儲存庫</option>
          {directory.data?.repositories.map((repo) => (
            <option key={repo.id} value={repo.id}>
              {repo.name}
            </option>
          ))}
        </select>
      </label>
      {directory.isError && <p role="alert">{failureText(directory.error)}</p>}
      {repositoryId && directory.isPending && <p role="status">載入儲存庫…</p>}
      {repositoryId && directory.data && !selected && <p role="status">無法選取指定的儲存庫。</p>}
      {selected && <RepositoryTools key={JSON.stringify(target)} target={target} />}
    </section>
  )
}

function RepositoryTools({ target }: { target: Target }) {
  const client = useQueryClient()
  const [editing, setEditing] = useState<NativeToolRow | 'new'>()
  const queryKey = [...nativeToolsKey(target.subject), target] as const
  const list = useInfiniteQuery({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const result = await operateNativeTools({
        data: { ...target, action: 'list', cursor: pageParam ?? undefined },
        signal,
      })
      if (result.status !== 'ok' || !('rows' in result) || !result.rows) throw result
      return result
    },
    getNextPageParam: (page) => page.nextCursor ?? undefined,
  })
  const write = useMutation({
    mutationFn: async (data: Write) => {
      const result = await operateNativeTools({ data })
      if (result.status !== 'ok') throw result
    },
    onSuccess: () => setEditing(undefined),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey }),
        client.invalidateQueries({ queryKey: conversationToolsKey(target.subject) }),
      ]),
  })
  const rows = list.data?.pages.flatMap((page) => page.rows) ?? []
  const canWrite = list.data?.pages[0]?.canWrite
  return (
    <>
      {list.isPending && <p role="status">載入儲存庫事項…</p>}
      {list.isError && <p role="alert">{failureText(list.error)}</p>}
      {write.isError && <p role="alert">{failureText(write.error)}</p>}
      {canWrite && !editing && (
        <Button
          variant="outline"
          onClick={() => {
            write.reset()
            setEditing('new')
          }}
        >
          建立{nouns[target.kind]}
        </Button>
      )}
      {editing && canWrite && (
        <ToolForm
          target={target}
          row={editing === 'new' ? undefined : editing}
          pending={write.isPending}
          close={() => setEditing(undefined)}
          submit={(input) => write.mutate(input)}
        />
      )}
      {!!rows.length && (
        <ul className="resource-list">
          {rows.map((row) => (
            <li key={row.id} className="resource-list-row">
              <strong>{row.title}</strong>
              {'date' in row && <span>{row.date ?? '日期未定'}</span>}
              {row.body && <p className="whitespace-pre-wrap">{row.body}</p>}
              {row.completed && <span>已結案</span>}
              {canWrite && !row.completed && !row.expense && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!editing || write.isPending}
                  onClick={() => {
                    write.reset()
                    setEditing(row)
                  }}
                >
                  編輯
                </Button>
              )}
              {canWrite &&
                !row.completed &&
                (target.kind === 'task' || target.kind === 'reminder') && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={write.isPending}
                    onClick={() => write.mutate({ ...target, id: row.id, action: 'complete' })}
                  >
                    結案
                  </Button>
                )}
              {canWrite &&
                !row.completed &&
                (target.kind === 'event' || target.kind === 'reminder') && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={write.isPending}
                    onClick={() => write.mutate({ ...target, id: row.id, action: 'cancel' })}
                  >
                    取消安排
                  </Button>
                )}
              {canWrite && target.kind === 'announcement' && row.version !== undefined && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={write.isPending}
                  onClick={() =>
                    write.mutate({
                      ...target,
                      id: row.id,
                      action: 'withdraw',
                      version: row.version!,
                    })
                  }
                >
                  撤回公告
                </Button>
              )}
              {row.expense && (
                <span>
                  {new Intl.NumberFormat('zh-TW', {
                    style: 'currency',
                    currency: row.expense.currency,
                    currencyDisplay: 'code',
                  }).format(row.expense.amount / (row.expense.currency === 'JPY' ? 1 : 100))}
                  {' · ' +
                    { pending: '待核銷', approved: '已核准', rejected: '已拒絕' }[
                      row.expense.state
                    ]}
                </span>
              )}
              {row.expense?.canReview &&
                row.expense.state === 'pending' &&
                row.version !== undefined && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={write.isPending}
                      onClick={() =>
                        write.mutate({
                          ...target,
                          id: row.id,
                          action: 'approve',
                          version: row.version!,
                        })
                      }
                    >
                      核准
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={write.isPending}
                      onClick={() =>
                        write.mutate({
                          ...target,
                          id: row.id,
                          action: 'reject',
                          version: row.version!,
                        })
                      }
                    >
                      拒絕
                    </Button>
                  </>
                )}
            </li>
          ))}
        </ul>
      )}
      {list.hasNextPage && (
        <Button
          variant="outline"
          disabled={list.isFetchingNextPage}
          onClick={() => void list.fetchNextPage()}
        >
          載入更多
        </Button>
      )}
    </>
  )
}

function ToolForm({
  target,
  row,
  pending,
  close,
  submit,
}: {
  target: Target
  row?: NativeToolRow
  pending: boolean
  close(): void
  submit(input: Write): void
}) {
  const [id] = useState(() => row?.id ?? crypto.randomUUID())
  const { kind } = target
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const read = (name: string) => String(fields.get(name) ?? '')
    const title = read('title').trim()
    const resource = { ...target, id, title }
    if (kind === 'announcement') {
      const body = read('body').trim()
      return submit(
        row?.version !== undefined
          ? { ...resource, action: 'revise', body, version: row.version }
          : { ...resource, action: 'publish', body },
      )
    }
    if (kind === 'expense') {
      const currency = read('currency')
      if (currency !== 'JPY' && currency !== 'TWD' && currency !== 'USD') return
      const evidence = { fileId: read('fileId'), revisionId: read('revisionId') }
      if (evidence.fileId && evidence.revisionId)
        submit({ ...resource, action: 'submit', amount: read('amount').trim(), currency, evidence })
      return
    }
    const date = read('date') || null
    submit(
      row
        ? {
            ...resource,
            action: 'edit',
            date,
            expectedTitle: row.title,
            expectedDate: row.date ?? null,
          }
        : { ...resource, action: 'create', date },
    )
  }
  return (
    <form
      aria-label={row ? '編輯事項' : '建立事項'}
      className="grid max-w-lg gap-3"
      onSubmit={save}
    >
      <label>
        名稱 <Input name="title" required maxLength={512} defaultValue={row?.title} />
      </label>
      {(kind === 'task' || kind === 'event' || kind === 'reminder') && (
        <label>
          日期{' '}
          <Input
            name="date"
            type="date"
            required={kind === 'reminder'}
            defaultValue={row?.date ?? ''}
          />
        </label>
      )}
      {kind === 'announcement' && (
        <label>
          公告內容 <textarea name="body" required maxLength={8192} defaultValue={row?.body} />
        </label>
      )}
      {kind === 'expense' && (
        <>
          <label>
            幣別{' '}
            <select name="currency">
              <option>TWD</option>
              <option>USD</option>
              <option>JPY</option>
            </select>
          </label>
          <label>
            報帳金額 <Input name="amount" required inputMode="decimal" maxLength={12} />
          </label>
          <RepositoryEvidencePicker
            scope={{ repositoryId: target.repositoryId, subject: target.subject }}
          />
        </>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {kind === 'expense' ? '固定收據並申報' : row ? '儲存修改' : '建立'}
        </Button>
        <Button type="button" variant="outline" disabled={pending} onClick={close}>
          返回
        </Button>
      </div>
    </form>
  )
}
