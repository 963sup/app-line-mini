import { refreshFamilies, refreshSources } from '../../../query/query-refresh.model'
import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { parseUsername } from '../../../../../contexts/governance/contracts/organization-client.api'
import { run as read } from '../../../../../contexts/governance/adapters/inbound/functions/iam/username/read-username.functions'
import { run as change } from '../../../../../contexts/governance/adapters/inbound/functions/iam/username/change-username.functions'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { accountManagementScope, addressScope } from '../account-query-keys.model'

export default function UsernameEditor({
  subject,
  renderUsername,
  organizationId,
}: {
  renderUsername?: (username: string) => ReactNode
  subject: string
  organizationId?: string
}) {
  const rules = useId()
  const target = organizationId
    ? { kind: 'Organization' as const, id: organizationId }
    : { kind: 'User' as const, id: subject }
  const client = useQueryClient()
  const queryKey = [...accountManagementScope(subject, target.id), 'username', target.kind]
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => read({ data: { subject, target }, signal }),
    refetchOnWindowFocus: false,
  })
  const [draft, setDraft] = useState<{ value: string; version: number }>()
  const save = useMutation({
    mutationFn: (input: { username: string; expectedVersion: number; requestId: string }) =>
      change({ data: { subject, target, ...input } }),
    onSuccess: async (result) => {
      if (result.status === 'invalid') return
      if (result.status === 'ok') setDraft(undefined)
      await Promise.all([
        refreshSources(client, [queryKey]),
        result.status === 'ok' && refreshFamilies(client, [addressScope(subject, target.id)]),
      ])
    },
  })
  if (query.isPending) return <p role="status">{m.loading()}</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>{m.retry()}</Button>
      </p>
    )
  const data = query.data
  if (data.status === 'inconsistent') return <p role="alert">{m.username_inconsistent()}</p>
  if (data.status !== 'unassigned' && data.status !== 'current')
    return <p role="alert">{m.account_management_required()}</p>
  const current = data.status === 'current' ? data.username : ''
  const value = draft?.value ?? current
  const username = parseUsername(value)
  const stale = draft && draft.version !== data.version
  const status = save.data?.status
  const disabled = !username || username === current || save.isPending || !!stale
  return (
    <form
      className="mt-3 grid max-w-sm gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!draft || disabled) return
        const prior = save.variables
        save.mutate({
          username,
          expectedVersion: draft.version,
          requestId:
            save.isError &&
            prior &&
            prior.username === username &&
            prior.expectedVersion === draft.version
              ? prior.requestId
              : crypto.randomUUID(),
        })
      }}
    >
      <p>{current ? m.username_current({ name: current }) : m.username_unassigned()}</p>
      {current && renderUsername?.(current)}
      <label className="grid gap-1">
        {m.username_label()}
        <Input
          aria-describedby={rules}
          aria-invalid={(!!draft && !username) || status === 'invalid' || status === 'conflict'}
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={39}
          disabled={save.isPending}
          value={value}
          onChange={(event) => {
            save.reset()
            setDraft({ value: event.target.value, version: draft?.version ?? data.version })
          }}
        />
      </label>
      <p id={rules} className="text-sm text-muted-foreground">
        {m.username_rules()}
      </p>
      {draft && !username && <p role="alert">{m.username_invalid()}</p>}
      {stale ? (
        <p role="alert">{m.username_stale()}</p>
      ) : status === 'conflict' ? (
        <p role="alert">{m.username_taken()}</p>
      ) : status === 'invalid' ? (
        <p role="alert">{m.username_invalid()}</p>
      ) : status && status !== 'ok' ? (
        <p role="alert">{m.account_management_required()}</p>
      ) : null}
      {save.isError && <p role="alert">{m.username_unknown()}</p>}
      {status === 'ok' && !save.isPending && <p role="status">{m.username_saved()}</p>}
      <Button type="submit" disabled={disabled}>
        {m.username_save()}
      </Button>
      {draft && (
        <Button
          type="button"
          variant="outline"
          disabled={save.isPending}
          onClick={() => {
            setDraft(undefined)
            save.reset()
          }}
        >
          {m.cancel()}
        </Button>
      )}
    </form>
  )
}
