import { formText } from '@/interfaces/shadcn/lib/form-text'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import type { AccountDirectoryEntry } from '../../../../../contexts/governance/contracts/organization-client.api'

import { Button } from '../../../../shadcn/components/ui/button'
import { Input } from '../../../../shadcn/components/ui/input'

type Draft = { id: string; kind: 'organization' | 'enterprise' }

export function CreateOwnerAccount({
  selected,
  onCreated,
  only,
}: {
  selected: AccountDirectoryEntry
  onCreated: (id: string) => void
  only?: Draft['kind']
}) {
  const [draft, setDraft] = useState<Draft>()
  const creation = useMutation({
    mutationFn: async ({ id, kind, name }: Draft & { name: string }) => {
      const response = await fetch('/api/account/manage-owners', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          accountId: id,
          name,
          organizationId: kind === 'enterprise' ? selected.id : undefined,
        }),
      })
      if (!response.ok) throw response
      return id
    },
    onSuccess: (id) => {
      setDraft(undefined)
      onCreated(id)
    },
  })
  const unconfirmed =
    creation.isError && (!(creation.error instanceof Response) || creation.error.status >= 500)
  function begin(kind: Draft['kind']) {
    creation.reset()
    setDraft({ id: kind + ':' + crypto.randomUUID(), kind })
  }
  if (!draft)
    return (
      <div className="grid gap-1 border-t pt-2">
        {only !== 'enterprise' && (
          <Button type="button" variant="ghost" onClick={() => begin('organization')}>
            {m.create_organization()}
          </Button>
        )}
        {only !== 'organization' && selected.canCreateEnterprise && (
          <Button type="button" variant="ghost" onClick={() => begin('enterprise')}>
            {m.create_enterprise()}
          </Button>
        )}
      </div>
    )
  const label = draft.kind === 'organization' ? m.organization() : m.enterprise()
  return (
    <form
      className="grid gap-2 border-t p-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (creation.isPending) return
        if (unconfirmed) {
          creation.mutate(creation.variables)
          return
        }
        const name = formText(new FormData(event.currentTarget).get('name')).trim()
        if (name) creation.mutate({ ...draft, name })
      }}
    >
      {draft.kind === 'enterprise' && (
        <p>{m.first_enterprise_organization({ name: selected.name })}</p>
      )}
      <label>
        {m.owner_name_label({ kind: label })}
        <Input
          name="name"
          autoFocus
          required
          pattern={'.*\\S.*'}
          maxLength={120}
          disabled={creation.isPending || unconfirmed}
        />
      </label>
      {creation.isError && (
        <p role="alert">
          {failureText(creation.error)}
          {unconfirmed && m.retry_same_request_suffix()}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={creation.isPending}>
          {unconfirmed ? m.confirm_creation_result() : m.confirm_create_named({ label })}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={creation.isPending || unconfirmed}
          onClick={() => setDraft(undefined)}
        >
          {m.cancel()}
        </Button>
      </div>
    </form>
  )
}
