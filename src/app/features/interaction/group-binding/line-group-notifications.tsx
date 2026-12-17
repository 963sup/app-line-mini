import { refreshFamilies } from '../../../query/refresh'
import * as m from '@/app/i18n/generated/messages.js'
import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { Switch } from '@/shadcn/components/ui/switch'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { failureText } from '@/app/feedback/failure-text'
import { lineCapabilities } from '@/contexts/account/contracts/client'
import type {
  LineBindingInput,
  LineBindingSettings,
  LineBindingView,
  LineCapability,
  ResourceScope,
} from '@/contexts/account/contracts/client'

function bindingQueryKey(subject: string, resource: ResourceScope) {
  return ['interaction.line-group', subject, resource.kind, resource.id]
}

async function groupSettings(input: LineBindingInput, subject: string) {
  const response = await fetch('/api/line/group-notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, expectedSubject: subject }),
  })
  if (!response.ok) throw response
  return response
}

export function LineGroupNotifications({
  resource,
  subject,
  repositoryStatus,
  id,
}: {
  resource: ResourceScope
  subject: string
  repositoryStatus?: string
  id?: string
}) {
  const [groupId, setGroupId] = useState('')
  const queryClient = useQueryClient()
  const settings = useQuery({
    queryKey: [...bindingQueryKey(subject, resource), repositoryStatus],
    queryFn: async (): Promise<LineBindingSettings> =>
      (await groupSettings({ action: 'inspect', resource }, subject)).json(),
  })
  const change = useMutation({
    mutationFn: (input: LineBindingInput) => groupSettings(input, subject),
    async onSettled(_, error, input) {
      if (!error && input.action === 'bind') setGroupId('')
      await refreshFamilies(queryClient, [bindingQueryKey(subject, input.resource)])
    },
  })
  return (
    <section id={id} className="grid gap-3 ui-panel-spacious">
      <h2 className="font-semibold">{m.line_group_integration()}</h2>
      {settings.isPending && <p role="status">{m.loading_group_binding()}</p>}
      {settings.isError && <p role="alert">{failureText(settings.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {settings.isSuccess && (
        <>
          {settings.data.bindings.length ? (
            <ul className="grid gap-3">
              {settings.data.bindings.map((group) => (
                <GroupSettings
                  key={group.groupId}
                  group={group}
                  available={settings.data.available}
                  resource={resource}
                  pending={change.isPending}
                  onChange={change.mutate}
                />
              ))}
            </ul>
          ) : (
            <p>{m.not_bound()}</p>
          )}
          {!settings.data.available.length && <p>{m.no_group_capabilities()}</p>}
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              change.mutate({ action: 'bind', resource, groupId: groupId.trim() })
            }}
          >
            <p>{m.line_group_id_instructions()}</p>
            <label className="grid gap-1">
              {m.line_group_id()}
              <Input
                value={groupId}
                onChange={(event) => setGroupId(event.target.value)}
                required
              />
            </label>
            <Button
              className="justify-self-start"
              type="submit"
              disabled={change.isPending || !/^C[0-9a-f]{32}$/i.test(groupId.trim())}
            >
              {m.bind_group()}
            </Button>
          </form>
        </>
      )}
    </section>
  )
}

/** Groups each binding and its controls in the shared neutral panel. */
function GroupSettings({
  group,
  available,
  resource,
  pending,
  onChange,
}: {
  group: LineBindingView
  available: Array<LineCapability>
  resource: ResourceScope
  pending: boolean
  onChange: (input: LineBindingInput) => void
}) {
  const { groupId } = group
  return (
    <li className="grid gap-2 ui-panel">
      <code className="break-all">{groupId}</code>
      <p>
        {!group.present
          ? m.bot_left_group()
          : group.state === 'active'
            ? m.enabled()
            : m.deactivated()}
      </p>
      <label className="flex items-center gap-2">
        <Switch
          checked={group.present && group.state === 'active'}
          disabled={pending || !group.present}
          onCheckedChange={(enabled) =>
            onChange({ action: 'set-state', resource, groupId, enabled })
          }
        />
        {m.enable_group()}
      </label>
      {[...new Set([...available, ...group.capabilities])].map((capability) => (
        <label className="flex items-center gap-2" key={capability}>
          <Switch
            checked={group.capabilities.includes(capability)}
            disabled={pending || !group.present}
            onCheckedChange={(enabled) =>
              onChange({ action: 'set-capability', resource, groupId, capability, enabled })
            }
          />
          {lineCapabilities[capability].label}
          {!available.includes(capability) && m.currently_unavailable_parenthetical()}
        </label>
      ))}
      <Button
        className="justify-self-start"
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => onChange({ action: 'remove', resource, groupId })}
      >
        {m.unbind()}
      </Button>
    </li>
  )
}
