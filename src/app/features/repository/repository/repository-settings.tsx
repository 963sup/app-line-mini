import * as m from '@/app/i18n/generated/messages.js'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/shadcn/components/ui/alert-dialog'
import { Switch } from '@/shadcn/components/ui/switch'
import { Button } from '@/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Input } from '@/shadcn/components/ui/input'
import { failureText } from '@/app/feedback/failure-text'
import { run as setVisibility } from '../../../../routes/functions/repository/repository/set-visibility.functions'
import { run as transferRepository } from '../../../../routes/functions/repository/repository/transfer-repository.functions'
import { useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repositoryKeys } from '../query-keys'
import { writeRepository } from './repository-queries'

type Confirmation = 'delete' | 'archive' | 'unarchive'
type Action = 'transfer' | 'rename' | Confirmation

const confirmations = {
  delete: { title: '刪除 Repository', action: '確認刪除' },
  archive: { title: '封存 Repository', action: '確認封存' },
  unarchive: { title: '解除封存 Repository', action: '確認解除封存' },
}

/** Uses shared controls for settings while preserving the existing confirmation flow. */
export function RepositorySettings({
  subject,
  ownerId,
  id,
  name,
  governanceVersion,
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
  governanceVersion: number
  visibility?: { visible: boolean; version: number }
  owners: readonly { id: string; name: string }[]
  archived: boolean
  onTransfer: (owner: string) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const client = useQueryClient()
  const [mode, setMode] = useState<Action>()
  const cancelConfirmation = useRef<HTMLButtonElement>(null)
  const [draft, setDraft] = useState('')
  const [expectedVersion, setExpectedVersion] = useState(governanceVersion)
  const [requestId, setRequestId] = useState('')
  const transfer = useMutation({
    mutationFn: async (destinationOwnerId: string) => {
      const result = await transferRepository({
        data: {
          subject,
          repositoryId: id,
          sourceOwnerId: ownerId,
          destinationOwnerId,
          requestId,
          expectedVersion,
        },
      })
      if (result.status !== 'ok')
        throw Error(
          result.status === 'forbidden'
            ? '需要同時管理兩個工作區。'
            : '移轉失敗，請重新核對來源、名稱與封存狀態。',
        )
    },
    onError: () => client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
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
    ) => writeRepository(ownerId, subject, { ...operation, id, expectedVersion }),
    onError: () => client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
    onSuccess: (_, operation) => {
      setMode(undefined)
      return Promise.all([
        client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
        client.invalidateQueries({ queryKey: repositoryKeys.access(subject, ownerId) }),
        operation.action === 'archive' || operation.action === 'unarchive'
          ? client.invalidateQueries({
              queryKey: [...repositoryKeys.activity(subject, ownerId), id],
            })
          : undefined,
        operation.action === 'delete' ? onDelete() : undefined,
      ])
    },
  })
  const busy = change.isPending || transfer.isPending
  const confirmation =
    mode === 'archive' || mode === 'unarchive' || mode === 'delete' ? mode : undefined
  const archiveAction = archived ? 'unarchive' : 'archive'

  function start(action?: Action) {
    change.reset()
    transfer.reset()
    if (action === 'transfer') setRequestId(crypto.randomUUID())
    setExpectedVersion(governanceVersion)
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
  }

  return (
    <section className="grid max-w-xl gap-4" aria-label={m.repository_settings()}>
      <h2 className="text-lg font-semibold">{m.settings_zh()}</h2>
      <label className="flex w-fit items-center gap-3">
        <Switch
          aria-label={m.public_repository_summary()}
          checked={!!visibility?.visible}
          disabled={publish.isPending || (archived && !visibility?.visible)}
          onCheckedChange={() => publish.mutate()}
        />
        {m.public_repository_summary()}
      </label>
      {publish.isError && <p role="alert">{failureText(publish.error)}</p>}
      {transfer.isError && <p role="alert">{failureText(transfer.error)}</p>}
      {!confirmation && change.isError && <p role="alert">{failureText(change.error)}</p>}
      <AlertDialog
        open={confirmation !== undefined}
        onOpenChange={(open, details) => {
          if (busy) {
            details.cancel()
            return
          }
          if (!open) start()
        }}
      >
        <div className="flex flex-wrap gap-4">
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={busy || archived}
            onClick={() => start('rename')}
          >
            {m.rename()}
          </Button>
          <AlertDialogTrigger
            render={<Button size="sm" variant="outline" disabled={busy} />}
            onClick={() => start(archiveAction)}
          >
            {confirmations[archiveAction].title}
          </AlertDialogTrigger>
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={busy || archived}
            onClick={() => start('transfer')}
          >
            {m.transfer_repository()}
          </Button>
          <AlertDialogTrigger
            render={<Button size="sm" variant="destructive" disabled={busy} />}
            onClick={() => start('delete')}
          >
            {m.delete_repository()}
          </AlertDialogTrigger>
        </div>
        <AlertDialogContent initialFocus={cancelConfirmation}>
          {confirmation && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>{confirmations[confirmation].title}</AlertDialogTitle>
                <AlertDialogDescription>
                  {confirmation === 'archive'
                    ? m.archive_repository_description()
                    : confirmation === 'unarchive'
                      ? m.unarchive_repository_description()
                      : m.confirm_delete_named({ name })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              {change.isError && <p role="alert">{failureText(change.error)}</p>}
              <AlertDialogFooter>
                <AlertDialogCancel ref={cancelConfirmation} disabled={busy}>
                  {m.cancel()}
                </AlertDialogCancel>
                <AlertDialogAction
                  variant={confirmation === 'delete' ? 'destructive' : 'default'}
                  disabled={busy}
                  onClick={() => change.mutate({ action: confirmation })}
                >
                  {confirmations[confirmation].action}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
      {(mode === 'rename' || mode === 'transfer') && (
        <form onSubmit={submit} className="grid gap-2 py-1">
          {mode === 'transfer' ? (
            <label>
              {m.destination_owner_id()}
              <NativeSelect
                required
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
              >
                <NativeSelectOption value="">{m.select_destination_owner()}</NativeSelectOption>
                {owners
                  .filter((owner) => owner.id !== ownerId)
                  .map((owner) => (
                    <NativeSelectOption key={owner.id} value={owner.id}>
                      {owner.name}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            </label>
          ) : (
            <label>
              {m.new_name()}
              <Input
                autoFocus
                required
                maxLength={512}
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="default"
              type="submit"
              disabled={busy || (mode === 'rename' && (!draft.trim() || draft.trim() === name))}
            >
              {mode === 'rename' ? m.save_name() : m.confirm_transfer()}
            </Button>
            <Button size="sm" type="button" variant="ghost" disabled={busy} onClick={() => start()}>
              {m.cancel()}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
