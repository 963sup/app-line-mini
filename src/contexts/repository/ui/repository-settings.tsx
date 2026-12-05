import { failureText } from '../../../integrations/http/failure-text'
import { run as setVisibility } from '../adapters/in/set-visibility.functions'
import { run as transferRepository } from '../adapters/in/transfer-repository.functions'
import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repositoryKeys } from './query-keys'
import { writeRepository } from './repository-queries'

type Action = 'transfer' | 'rename' | 'delete' | 'archive' | 'unarchive'

const confirmations = {
  transfer: '確認移轉',
  rename: '儲存名稱',
  delete: '確認刪除',
  archive: '確認封存',
  unarchive: '確認解除封存',
}

export function RepositorySettings({
  subject,
  ownerId,
  id,
  name,
  onDelete,
  onTransfer,
  archived,
  visibility,
  owners,
}: {
  subject: string
  ownerId: string
  id: string
  name: string
  visibility?: { visible: boolean; version: number }
  owners: readonly { id: string; name: string }[]
  archived: boolean
  onTransfer: (owner: string) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const client = useQueryClient()
  const [mode, setMode] = useState<Action>()
  const [draft, setDraft] = useState('')
  const [requestId, setRequestId] = useState('')
  const transfer = useMutation({
    mutationFn: async (destinationOwnerId: string) => {
      const result = await transferRepository({
        data: { subject, repositoryId: id, sourceOwnerId: ownerId, destinationOwnerId, requestId },
      })
      if (result.status !== 'ok')
        throw Error(
          result.status === 'forbidden'
            ? '需要同時管理兩個工作區。'
            : '移轉失敗，請重新核對來源、名稱與封存狀態。',
        )
    },
    onSuccess: async (_, destination) => {
      setMode(undefined)
      await onTransfer(destination)
    },
  })
  const publish = useMutation({
    mutationFn: async () => {
      const result = await setVisibility({
        data: {
          subject,
          ownerId,
          id,
          visible: !visibility?.visible,
          version: visibility?.version ?? 0,
        },
      })
      if (result.status !== 'ok') throw result
    },
    onSettled: () => client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
  })
  const change = useMutation({
    mutationFn: (
      operation:
        { action: 'rename'; name: string } | { action: Exclude<Action, 'rename' | 'transfer'> },
    ) => writeRepository(ownerId, subject, { ...operation, id }),
    onSuccess: (_, operation) => {
      setMode(undefined)
      return Promise.all([
        client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
        client.invalidateQueries({ queryKey: repositoryKeys.access(subject, ownerId) }),
        operation.action === 'delete' ? onDelete() : undefined,
      ])
    },
  })
  const busy = change.isPending || transfer.isPending

  function start(action?: Action) {
    change.reset()
    transfer.reset()
    if (action === 'transfer') setRequestId(crypto.randomUUID())
    setDraft(action === 'rename' ? name : '')
    setMode(action)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    if (mode === 'rename' && draft.trim() && draft.trim() !== name)
      change.mutate({ action: 'rename', name: draft.trim() })
    if (mode === 'transfer') {
      if (draft.trim() && draft.trim() !== ownerId) transfer.mutate(draft.trim())
      return
    }
    if (mode && mode !== 'rename') change.mutate({ action: mode })
  }

  return (
    <section className="grid max-w-xl gap-4" aria-label="Repository 設定">
      <h2 className="text-lg font-semibold">設定</h2>
      <button type="button" role="switch" aria-label="公開 Repository 摘要" aria-checked={!!visibility?.visible}
        disabled={publish.isPending || (archived && !visibility?.visible)} onClick={() => publish.mutate()}
        className="group flex w-fit items-center gap-3 disabled:opacity-50">
        <span aria-hidden="true" className="inline-flex h-6 w-11 items-center rounded-full bg-muted-foreground p-0.5 group-aria-checked:bg-primary">
          <span className="size-5 rounded-full bg-background transition-transform group-aria-checked:translate-x-5" />
        </span>公開 Repository 摘要
      </button>
      {publish.isError && <p role="alert">{failureText(publish.error)}</p>}
      {transfer.isError && <p role="alert">{failureText(transfer.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      <div className="flex flex-wrap gap-4">
        <button type="button" disabled={busy || archived} onClick={() => start('rename')}>
          重新命名
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => start(archived ? 'unarchive' : 'archive')}
        >
          {archived ? '解除封存 Repository' : '封存 Repository'}
        </button>
        <button type="button" disabled={busy || archived} onClick={() => start('transfer')}>
          移轉 Repository
        </button>
        <button
          type="button"
          className="text-destructive"
          disabled={busy}
          onClick={() => start('delete')}
        >
          刪除 Repository
        </button>
      </div>
      {mode && (
        <form onSubmit={submit} className="grid gap-2 py-1">
          {mode === 'transfer' ? (
            <label>
              目的所有者 ID
              <select
                required
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
              >
                <option value="">選擇目的所有者</option>
                {owners
                  .filter((owner) => owner.id !== ownerId)
                  .map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.name}
                    </option>
                  ))}
              </select>
            </label>
          ) : mode === 'rename' ? (
            <label>
              新名稱
              <input
                autoFocus
                required
                maxLength={512}
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
                className="w-full rounded border px-2 py-1"
              />
            </label>
          ) : (
            <p>
              {mode === 'archive'
                ? '封存後可讀取既有 Issue，來源內容暫停寫入。'
                : mode === 'unarchive'
                  ? '解除封存後將恢復 Repository 的寫入操作。'
                  : '確定刪除「' + name + '」？'}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || (mode === 'rename' && (!draft.trim() || draft.trim() === name))}
            >
              {confirmations[mode]}
            </button>
            <button type="button" disabled={busy} onClick={() => start()}>
              取消
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
