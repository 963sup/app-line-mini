import { groupKeys, groupMutationPolicy, groupRequest } from './interaction-group-request.model'
import { refreshFamilies } from '../../../query/query-refresh.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Switch } from '@/interfaces/shadcn/components/ui/switch'
import { Suspense, lazy, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { lineCapabilities } from '../../../../../contexts/communication/contracts/channel-client.api'
import type {
  LineBindingInput,
  LineBindingSettings,
  LineBindingView,
  LineCapability,
} from '../../../../../contexts/communication/contracts/channel-client.api'
import type { ResourceScope } from '@/contexts/governance/contracts/iam-client.api'

const Assistant = lazy(() => import('./interaction-group-assistant.view'))

type BindingMutation = Exclude<LineBindingInput, { action: 'inspect' }>

function bindingQueryKey(subject: string, resource: ResourceScope) {
  return ['interaction.line-group', subject, resource.kind, resource.id]
}

export function LineGroupNotifications({
  resource,
  subject,
  initialGroupId,
  repositoryStatus,
  id,
}: {
  resource: ResourceScope
  subject: string
  initialGroupId?: string
  repositoryStatus?: string
  id?: string
}) {
  const [groupId, setGroupId] = useState(initialGroupId ?? '')
  const queryClient = useQueryClient()
  const settings = useQuery({
    queryKey: [...bindingQueryKey(subject, resource), repositoryStatus],
    queryFn: async ({ signal }): Promise<LineBindingSettings> =>
      (await groupRequest(subject, { action: 'inspect', resource }, signal)).json(),
  })
  const change = useMutation({
    ...groupMutationPolicy,
    mutationFn: (input: BindingMutation) => groupRequest(subject, input),
    async onSettled(_, error, input) {
      if (!initialGroupId && !error && input.action === 'bind') setGroupId('')
      await refreshFamilies(queryClient, [
        bindingQueryKey(subject, input.resource),
        groupKeys.resources(subject, input.groupId),
        groupKeys.work(subject, input.groupId, input.resource),
      ])
    },
  })
  const groups =
    settings.data?.bindings.filter((row) => !initialGroupId || row.groupId === initialGroupId) ?? []
  return (
    <section id={id} className="grid gap-3 ui-panel-spacious">
      <h2 className="font-semibold">{m.line_group_integration()}</h2>
      {settings.isPending && <p role="status">{m.loading_group_binding()}</p>}
      {settings.isError && <p role="alert">{failureText(settings.error)}</p>}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {settings.isSuccess && (
        <>
          {groups.length ? (
            <ul className="grid gap-3">
              {groups.map((group) => (
                <GroupSettings
                  key={JSON.stringify([subject, resource, repositoryStatus, group.groupId])}
                  subject={subject}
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
          {(!initialGroupId || !groups.some((row) => row.present)) && (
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
                  readOnly={!!initialGroupId}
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
          )}
        </>
      )}
    </section>
  )
}

/** Groups each binding and its controls in the shared neutral panel. */
function GroupSettings({
  group,
  subject,
  available,
  resource,
  pending,
  onChange,
}: {
  subject: string
  group: LineBindingView
  available: Array<LineCapability>
  resource: ResourceScope
  pending: boolean
  onChange: (input: BindingMutation) => void
}) {
  const { groupId } = group
  const [open, setOpen] = useState(false)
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
      {resource.kind === 'Repository' && (
        <div className="grid gap-3 border-t pt-3">
          <Button
            type="button"
            variant="outline"
            className="justify-self-start"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {m.assistant_group_title()}
          </Button>
          {open &&
            (group.present && group.state === 'active' ? (
              <Suspense fallback={<p role="status">{m.assistant_group_check()}</p>}>
                <Assistant
                  subject={subject}
                  groupId={groupId}
                  repositoryId={resource.id}
                  pending={pending}
                />
              </Suspense>
            ) : (
              <p>{m.assistant_group_closed()}</p>
            ))}
        </div>
      )}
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
