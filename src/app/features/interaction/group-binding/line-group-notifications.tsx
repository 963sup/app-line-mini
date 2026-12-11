import { Input } from '@/shadcn/components/ui/input'
import { Button } from '@/shadcn/components/ui/button'
import { Switch } from '@/shadcn/components/ui/switch'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { failureText } from '@/app/feedback/failure-text'
import {
  lineCapabilities,
  type LineBindingInput,
  type LineCapability,
  type LineBindingView,
  type LineBindingSettings,
  type ResourceScope,
} from '@/contexts/interaction/contracts/client'

import { run as manageGroupBinding } from '../../../../routes/functions/interaction/group-binding/manage-group-binding.functions.ts'

function bindingQueryKey(subject: string, resource: ResourceScope) {
  return ['interaction.line-group', subject, resource.kind, resource.id]
}

async function groupSettings(input: LineBindingInput, subject: string) {
  if (input.resource.kind !== 'Project') {
    const result = await manageGroupBinding({ data: { ...input, expectedSubject: subject } })
    if (result.status !== 'ok') throw result
    return result
  }
  const response = await fetch('/api/line/group-notifications', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...input, expectedSubject: subject }),
  })
  if (!response.ok) throw response
  return response.json()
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
    queryFn: async (): Promise<LineBindingSettings> => {
      const result = await groupSettings({ action: 'inspect', resource }, subject)
      if (!result || !('bindings' in result) || !('available' in result))
        throw new Error('無效的群組綁定查詢結果')
      return result
    },
  })
  const change = useMutation({
    mutationFn: (input: LineBindingInput) => groupSettings(input, subject),
    async onSettled(_, error, input) {
      if (!error && input.action === 'bind') setGroupId('')
      await queryClient.invalidateQueries({
        queryKey: bindingQueryKey(subject, input.resource),
      })
    },
  })
  return (
    <section id={id} className="grid gap-3 rounded-lg border p-4">
      <h2 className="font-semibold">LINE 群組整合</h2>
      {settings.isPending && <p role="status">載入群組綁定中…</p>}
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
            <p>未綁定</p>
          )}
          {!settings.data.available.length && <p>目前此資源沒有可啟用的群組能力。</p>}
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              change.mutate({ action: 'bind', resource, groupId: groupId.trim() })
            }}
          >
            <p>在 LINE 群組 @標註機器人並輸入「查詢群組 ID」，十分鐘內貼上回覆的 ID。</p>
            <label className="grid gap-1">
              LINE 群組 ID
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
              綁定群組
            </Button>
          </form>
        </>
      )}
    </section>
  )
}

function GroupSettings({
  group,
  available,
  resource,
  pending,
  onChange,
}: {
  group: LineBindingView
  available: LineCapability[]
  resource: ResourceScope
  pending: boolean
  onChange: (input: LineBindingInput) => void
}) {
  const { groupId } = group
  return (
    <li className="grid gap-2 rounded-md border p-3">
      <code className="break-all">{groupId}</code>
      <p>{!group.present ? '機器人已離群' : group.state === 'active' ? '已啟用' : '已停用'}</p>
      <label className="flex items-center gap-2">
        <Switch
          checked={group.present && group.state === 'active'}
          disabled={pending || !group.present}
          onCheckedChange={(enabled) =>
            onChange({ action: 'set-state', resource, groupId, enabled })
          }
        />
        啟用群組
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
          {!available.includes(capability) && '（目前不可用）'}
        </label>
      ))}
      <Button
        className="justify-self-start"
        type="button"
        variant="outline"
        disabled={pending}
        onClick={() => onChange({ action: 'remove', resource, groupId })}
      >
        解除綁定
      </Button>
    </li>
  )
}
