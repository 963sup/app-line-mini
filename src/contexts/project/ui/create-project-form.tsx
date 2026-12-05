import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { createProject } from './project-queries'
import { projectKeys } from './query-keys'
import { failureText } from '../../../integrations/http/failure-text'

export function CreateProjectForm({
  ownerId,
  subject,
  label,
}: {
  ownerId: string
  subject: string
  label: string
}) {
  const client = useQueryClient()
  const listKey = projectKeys.list(subject, ownerId)
  const [requestId, setRequestId] = useState('')
  const [title, setTitle] = useState('')
  const [unconfirmed, setUnconfirmed] = useState(false)
  const creation = useMutation({
    mutationFn: async (fields: { title: string; requestId: string }) => {
      const result = await createProject(ownerId, subject, fields).catch((error) => {
        setUnconfirmed(true)
        throw error
      })
      setUnconfirmed(false)
      if (result.status !== 'ok') throw result
    },
    onSuccess: async () => {
      setRequestId('')
      setTitle('')
      await client.invalidateQueries({ queryKey: listKey })
    },
  })
  const saving = creation.isPending

  function submit(event: FormEvent) {
    event.preventDefault()
    if (saving || !title.trim()) return
    creation.mutate(
      unconfirmed && creation.variables ? creation.variables : { title: title.trim(), requestId },
    )
  }

  return (
    <div>
      {
        <button
          type="button"
          className={
            label === 'New project'
              ? 'rounded-md bg-primary px-4 py-2 text-primary-foreground'
              : 'px-2 py-1 text-left text-sm'
          }
          aria-expanded={!!requestId}
          disabled={saving || unconfirmed}
          onClick={() => {
            setRequestId(requestId ? '' : crypto.randomUUID())
            creation.reset()
          }}
        >
          {label}
        </button>
      }
      {requestId && (
        <form onSubmit={submit} className="grid gap-2 px-2 py-1">
          <label>
            專案名稱
            <input
              autoFocus
              required
              maxLength={512}
              value={title}
              disabled={saving || unconfirmed}
              onChange={(event) => setTitle(event.target.value)}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          {creation.isError && (
            <p role="alert">
              {failureText(creation.error)}
              {unconfirmed && ' 可重送同一筆請求。'}
            </p>
          )}
          <button type="submit" disabled={saving || !title.trim()}>
            {saving ? '建立中…' : unconfirmed ? '確認建立結果' : '建立'}
          </button>
        </form>
      )}
    </div>
  )
}
