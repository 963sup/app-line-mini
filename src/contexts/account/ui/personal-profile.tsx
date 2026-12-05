import { Achievements } from './achievements'
import { failureText } from '../../../integrations/http/failure-text'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { MiniAppAccount } from '../../iam/contracts/index'

export function PersonalProfile({
  account,
  onNameChange,
}: {
  account: MiniAppAccount
  onNameChange: (name: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(account.displayName)
  const [failedPhoto, setFailedPhoto] = useState<string>()
  const save = useMutation({
    mutationFn: async (name: string) => {
      const response = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'rename', name }),
      })
      if (!response.ok) throw response
      const result: { user: { name: string } } = await response.json()
      return result.user.name
    },
    onSuccess: (name) => {
      onNameChange(name)
      setEditing(false)
    },
  })
  return (
    <section aria-label="個人資料" className="grid content-start gap-4">
      <div
        aria-hidden="true"
        className="grid size-24 place-items-center overflow-hidden rounded-full border bg-muted text-3xl md:size-40"
      >
        {account.pictureUrl && failedPhoto !== account.pictureUrl ? (
          <img
            src={account.pictureUrl}
            alt=""
            className="size-full object-cover"
            onError={() => setFailedPhoto(account.pictureUrl)}
          />
        ) : (
          Array.from(account.displayName)[0]
        )}
      </div>
      <h2 className="break-words text-xl font-semibold">{account.displayName}</h2>
      {editing ? (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!save.isPending && name.trim()) save.mutate(name.trim())
          }}
        >
          <label>
            顯示名稱
            <input
              required
              maxLength={512}
              value={name}
              disabled={save.isPending}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-md border p-2"
            />
          </label>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={save.isPending || !name.trim()}
              className="rounded-md bg-primary px-3 py-2 text-primary-foreground"
            >
              儲存
            </button>
            <button type="button" disabled={save.isPending} onClick={() => setEditing(false)}>
              取消
            </button>
          </div>
          {save.isError && <p role="alert">{failureText(save.error)}</p>}
        </form>
      ) : (
        <button
          type="button"
          className="w-fit rounded-md border px-3 py-2 text-sm"
          onClick={() => {
            setName(account.displayName)
            save.reset()
            setEditing(true)
          }}
        >
          編輯個人資料
        </button>
      )}
      <Achievements uid={account.id} />
    </section>
  )
}
