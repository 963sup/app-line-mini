import { useRepository } from '../repository-use-repository.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import { RepositoryEditForm } from './repository-edit-form.view'
import type { SettingsTarget } from './repository-edit-form.view'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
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
} from '@/interfaces/shadcn/components/ui/alert-dialog'
import { LabeledSwitch } from '@/interfaces/shadcn/components/ui/labeled-switch'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { run as setVisibility } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/set-visibility.functions'
import { run as transferRepository } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/transfer-repository.functions'
import { useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { browseScope } from '../repository-query-keys.model'
import { writeRepository } from './repository-write-repository.model'

type Confirmation = 'delete' | 'archive' | 'unarchive'
type Action = 'transfer' | Confirmation

export function RepositoryVisibility({ target }: { target: SettingsTarget }) {
  const { subject, ownerId, repositoryId: id, archived, visibility } = target
  const client = useQueryClient()
  const { sources, useCommand } = useRepository()
  const publish = useCommand('repository.visibility', {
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
    onSettled: () =>
      refreshFamilies(client, [sources.list(subject, ownerId), browseScope(subject)]),
  })
  return (
    <>
      <LabeledSwitch
        label={m.public_repository_summary()}
        checked={visibility?.visible === true}
        onLabel={m.visibility_public()}
        offLabel={m.visibility_private()}
        description={m.public_summary_notice()}
        disabled={publish.isPending || (archived && !visibility?.visible)}
        onChange={() => publish.mutate()}
      />
      {publish.isError && <p role="alert">{failureText(publish.error)}</p>}
    </>
  )
}

export function RepositoryGeneral({
  target,
  canRename,
}: {
  target: SettingsTarget
  canRename: boolean
}) {
  const { name, description, archived, governanceVersion } = target
  const [edit, setEdit] = useState<{
    field: 'name' | 'description'
    value: string
    expectedVersion: number
  }>()
  const value = edit?.value.trim() ?? ''
  const rename = edit?.field === 'name'
  function start(field: 'name' | 'description') {
    setEdit({
      field,
      value: field === 'name' ? name : (description ?? ''),
      expectedVersion: governanceVersion,
    })
  }
  const label = m.repo_about()
  return (
    <section className="grid max-w-xl gap-4" aria-label={m.repository_settings()}>
      {canRename && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">{m.repo_name_label()}</h2>
            <p className="break-all">{name}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={archived || !!edit}
            onClick={() => start('name')}
          >
            {m.rename()}
          </Button>
        </div>
      )}
      <div className="grid gap-2">
        <h2 className="text-lg font-semibold">{label}</h2>
        <p className="break-words">{description ?? m.not_set()}</p>
        <Button
          className="w-fit"
          size="sm"
          variant="outline"
          disabled={archived || !!edit}
          onClick={() => start('description')}
        >
          {description ? m.edit_named_field({ label }) : m.add_named_field({ label })}
        </Button>
      </div>
      {edit && !archived && (
        <RepositoryEditForm
          target={target}
          expectedVersion={edit.expectedVersion}
          edit={
            rename
              ? { action: 'rename', name: value }
              : { action: 'set-description', description: value || null }
          }
          disabled={rename ? !value || value === name : value === (description ?? '')}
          saveLabel={rename ? m.save_name() : m.save() + label}
          onClose={() => setEdit(undefined)}
        >
          {(pending) => (
            <>
              <label>
                {rename ? m.new_name() : label}
                <Input
                  autoFocus
                  disabled={pending}
                  required={rename}
                  maxLength={512}
                  value={edit.value}
                  onChange={(event) => setEdit({ ...edit, value: event.target.value })}
                />
              </label>
              {!rename && (
                <p className="text-sm text-muted-foreground">
                  {m.clear_by_saving_empty()}
                  {label}。
                </p>
              )}
            </>
          )}
        </RepositoryEditForm>
      )}
    </section>
  )
}

export function RepositoryAdvancedSettings({
  target,
  onDelete,
  onTransfer,
}: {
  target: SettingsTarget & { owners: ReadonlyArray<{ id: string; name: string }> }
  onTransfer: (owner: string) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const { subject, ownerId, repositoryId: id, name, governanceVersion, archived, owners } = target
  const client = useQueryClient()
  const { sources, useCommand } = useRepository()
  const refresh = () => refreshFamilies(client, [sources.list(subject, ownerId)])
  const [mode, setMode] = useState<Action>()
  const cancelConfirmation = useRef<HTMLButtonElement>(null)
  const [draft, setDraft] = useState('')
  const [expectedVersion, setExpectedVersion] = useState(governanceVersion)
  const [requestId, setRequestId] = useState('')
  const transfer = useCommand('repository.transfer', {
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
            ? m.repository_transfer_permission()
            : m.repository_transfer_error(),
        )
    },
    onError: refresh,
    onSuccess: async (_, destination) => {
      setMode(undefined)
      await onTransfer(destination)
    },
  })
  const change = useCommand('repository.manage', {
    mutationFn: (action: Confirmation) =>
      writeRepository(ownerId, subject, { action, id, expectedVersion }),
    onError: refresh,
    onSuccess: (_, action) => {
      setMode(undefined)
      return Promise.all([
        refreshFamilies(client, [
          sources.list(subject, ownerId),
          sources.access(subject, ownerId),
          action === 'delete' ? browseScope(subject) : [...sources.activity(subject, ownerId), id],
        ]),
        action === 'delete' && onDelete(),
      ])
    },
  })
  const busy = change.isPending || transfer.isPending
  const confirmation = mode === 'transfer' ? undefined : mode
  const destinations = owners.filter((owner) => owner.id !== ownerId)
  const confirmations = {
    delete: { title: m.delete_repository(), action: m.confirm_delete() },
    archive: { title: m.archive_repository(), action: m.confirm_repo_archive() },
    unarchive: { title: m.unarchive_repository(), action: m.confirm_repo_unarchive() },
  }
  const archiveAction = archived ? 'unarchive' : 'archive'

  function start(action?: Action) {
    change.reset()
    transfer.reset()
    if (action === 'transfer') setRequestId(crypto.randomUUID())
    setExpectedVersion(governanceVersion)
    setDraft('')
    setMode(action)
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!busy && mode === 'transfer' && draft && draft !== ownerId) transfer.mutate(draft)
  }

  return (
    <section className="grid max-w-xl gap-4" aria-label={m.repository_settings()}>
      <h2 className="text-lg font-semibold">{m.repository_advanced_nav()}</h2>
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
            disabled={busy || archived || !destinations.length}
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
                  onClick={() => change.mutate(confirmation)}
                >
                  {confirmations[confirmation].action}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
      {!archived && !destinations.length && (
        <p className="text-sm text-muted-foreground">{m.settings_transfer_none()}</p>
      )}
      {mode === 'transfer' && (
        <form onSubmit={submit} className="grid gap-2 py-1">
          <p>{m.transfer_effects()}</p>
          <label>
            {m.transfer_destination()}
            <NativeSelect
              required
              value={draft}
              disabled={busy}
              onChange={(event) => setDraft(event.target.value)}
            >
              <NativeSelectOption value="">{m.select_destination_owner()}</NativeSelectOption>
              {destinations.map((owner) => (
                <NativeSelectOption key={owner.id} value={owner.id}>
                  {owner.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <div className="flex gap-2">
            <Button size="sm" variant="default" type="submit" disabled={busy || !draft}>
              {m.confirm_transfer()}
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
