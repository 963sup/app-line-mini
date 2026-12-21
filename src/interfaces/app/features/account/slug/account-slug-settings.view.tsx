import { refreshFamilies } from '../../../query/query-refresh.model'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/slugs/slugs.functions'
import { parseSlug } from '../../../../../contexts/governance/contracts/organization-client.api'
import { accountManagementScope, addressScope } from '../account-query-keys.model'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'

type SlugDraft = { slug: string; generation: string; expectedVersion: number }
type Resource = {
  subject: string
  ownerId: string
  id: string
  collection: 'Repository' | 'Team' | 'Enterprise' | 'EnterpriseTeam'
}
type Settings = Resource & { renderLink: (username: string, slug: string) => ReactNode }

export function SlugSettings(props: Settings) {
  const [open, setOpen] = useState(false)
  if (props.collection === 'Repository')
    return (
      <section className="ui-panel-spacious">
        <h2 className="font-semibold">{m.repository_url_name()}</h2>
        <Editor key={JSON.stringify([props.subject, props.ownerId, props.id])} {...props} />
      </section>
    )
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{m.slug_settings()}</summary>
      {open && (
        <Editor
          key={JSON.stringify([props.subject, props.ownerId, props.collection, props.id])}
          {...props}
        />
      )}
    </details>
  )
}

function Editor({ renderLink, ...resource }: Settings) {
  const rules = useId()
  const client = useQueryClient()
  const queryKey = [
    ...accountManagementScope(resource.subject, resource.ownerId),
    'slug',
    resource.collection,
    resource.id,
  ]
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => run({ data: { ...resource, action: 'read' }, signal }),
    refetchOnWindowFocus: false,
  })
  const [draft, setDraft] = useState<SlugDraft>()
  const save = useMutation({
    mutationFn: (input: SlugDraft & { requestId: string }) =>
      run({ data: { ...resource, action: 'change', ...input } }),
    onSuccess: async (result) => {
      if (result.status === 'ok') setDraft(undefined)
      await refreshFamilies(client, [
        queryKey,
        [...addressScope(resource.subject, resource.ownerId), resource.collection, resource.id],
      ])
    },
  })
  if (query.isPending) return <p role="status">{m.loading()}</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  const data = query.data
  if (data.status !== 'ok')
    return (
      <p role="status">
        {data.status === 'unassigned' ? m.slug_owner_required() : m.account_management_required()}
      </p>
    )
  // An edit belongs to the original generation and version, even after a refetch.
  const stale =
    !!draft && (draft.generation !== data.generation || draft.expectedVersion !== data.version)
  const name = parseSlug(draft?.slug)
  const disabled = !name || name === data.slug || stale || save.isPending
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!draft || disabled) return
        const requestId = save.isError ? save.variables.requestId : crypto.randomUUID()
        save.mutate({ ...draft, requestId })
      }}
    >
      {data.slug && renderLink(data.username, data.slug)}
      <p id={rules}>{m.slug_rules()}</p>
      <label>
        {resource.collection === 'Repository' ? m.repository_url_name() : m.slug_label()}
        <Input
          aria-describedby={rules}
          aria-invalid={!!draft && !name}
          autoCapitalize="none"
          spellCheck={false}
          disabled={save.isPending || stale}
          value={draft?.slug ?? data.slug ?? ''}
          onChange={(e) => {
            save.reset()
            setDraft({
              slug: e.target.value,
              expectedVersion: draft?.expectedVersion ?? data.version,
              generation: draft?.generation ?? data.generation,
            })
          }}
        />
      </label>
      <Button type="submit" disabled={disabled}>
        {m.slug_save()}
      </Button>
      {draft && (
        <Button
          type="button"
          variant="outline"
          disabled={save.isPending}
          onClick={() => {
            save.reset()
            setDraft(undefined)
          }}
        >
          {m.cancel()}
        </Button>
      )}
      {save.isError && <p role="alert">{failureText(save.error)}</p>}
      {stale ? (
        <p role="alert">{m.slug_stale()}</p>
      ) : (
        save.data && save.data.status !== 'ok' && <p role="alert">{m.slug_conflict()}</p>
      )}
    </form>
  )
}
