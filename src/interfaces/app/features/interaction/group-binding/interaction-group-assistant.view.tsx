import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Textarea } from '@/interfaces/shadcn/components/ui/textarea'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { Switch } from '@/interfaces/shadcn/components/ui/switch'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { formatDateTime } from '@/interfaces/app/i18n/i18n-formatting.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { refreshFamilies } from '../../../query/query-refresh.model'
import type {
  AssistantCheck,
  AssistantSettings,
} from '../../../../../contexts/communication/contracts/channel-client.api'

type Props = { subject: string; groupId: string; repositoryId: string; pending: boolean }
type Change =
  | { action: 'conversation-disable' | 'conversation-retry'; policyId: string }
  | {
      action: 'conversation-enable'
      authors: Array<string>
      notice: string
      retentionHours: number
      membersNotifiedAndAuthorized: true
      candidateTimeZone?: string
      collectAttachmentMetadata: boolean
      processAttachmentContent: boolean
      includeMediaInAnswers: boolean
    }

function explain(error: unknown) {
  if (error instanceof Response) {
    if (error.status === 403) return m.assistant_group_denied()
    if (error.status === 409) return m.assistant_group_conflict()
    if (error.status === 503) return m.assistant_group_bot()
    if (error.status === 400) return m.assistant_group_invalid()
  }
  return failureText(error)
}

export default function GroupAssistant({ subject, groupId, repositoryId, pending }: Props) {
  const client = useQueryClient()
  const key = ['interaction.assistant', subject, repositoryId, groupId]
  async function send(payload: object, signal?: AbortSignal) {
    const res = await fetch('/api/line/group-notifications', {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        resource: { kind: 'Repository', id: repositoryId },
        groupId,
        expectedSubject: subject,
      }),
    })
    if (!res.ok) throw res
    return res
  }
  const status = useQuery({
    queryKey: key,
    retry: false,
    gcTime: 0,
    queryFn: async ({ signal }): Promise<AssistantSettings> =>
      (await send({ action: 'conversation-settings' }, signal)).json(),
  })
  const data = status.data
  const check = useMutation({
    retry: false,
    gcTime: 0,
    networkMode: 'always',
    onError: async (error) => {
      if (error instanceof Response && (error.status === 403 || error.status === 401))
        await status.refetch()
    },
    mutationFn: async () => {
      const res = await send({ action: 'conversation-check-assistant' })
      const result: AssistantCheck = await res.json()
      return { result, at: Date.now(), destination: data?.destination }
    },
  })
  const change = useMutation({
    retry: false,
    gcTime: 0,
    mutationFn: async (input: Change) => {
      if (!data) throw Error(m.assistant_group_conflict())
      await send({ ...input, destination: data.destination })
    },
    onSettled: () =>
      refreshFamilies(client, [
        key,
        ['conversation.tools', subject],
        ['conversation.reviews', subject],
      ]),
  })
  const expiry = data?.state === 'active' ? data.expiresAt : undefined
  const { refetch } = status
  useEffect(() => {
    if (!expiry) return
    const timer = setTimeout(() => void refetch(), Math.max(1000, expiry - Date.now() + 100))
    return () => clearTimeout(timer)
  }, [expiry, refetch])
  const busy = pending || status.isFetching || change.isPending || check.isPending
  return (
    <section aria-label={m.assistant_group_title()} className="grid min-w-0 gap-3 text-sm">
      <Button
        variant="outline"
        type="button"
        className="justify-self-start"
        disabled={busy}
        onClick={() => {
          check.reset()
          change.reset()
          void refetch()
        }}
      >
        {m.assistant_group_refresh()}
      </Button>
      {status.isFetching && <p role="status">{m.assistant_group_check()}</p>}
      {status.isError && <p role="alert">{explain(status.error)}</p>}
      {change.isError && <p role="alert">{explain(change.error)}</p>}
      {change.isSuccess && status.isSuccess && <p role="status">{m.assistant_group_saved()}</p>}
      {status.isSuccess && data && (
        <>
          <p role="status" className="font-semibold">
            {data.state === 'active'
              ? data.paused
                ? m.assistant_group_paused()
                : m.assistant_group_active()
              : data.state === 'expired'
                ? m.assistant_group_expired()
                : m.assistant_group_inactive()}
          </p>
          <p className="text-muted-foreground">
            {data.configured ? m.assistant_group_ready() : m.assistant_group_key()}
          </p>
          {data.configured && (
            <div className="grid gap-2 rounded-lg border p-3">
              <p className="text-muted-foreground">{m.assistant_check_hint()}</p>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => check.mutate()}
              >
                {check.isPending ? m.assistant_check_running() : m.assistant_check_title()}
              </Button>
              {check.isError && (
                <p role="alert">
                  {check.error instanceof Response && check.error.status === 429
                    ? m.assistant_check_budget()
                    : explain(check.error)}
                </p>
              )}
              {check.data?.destination === data.destination && (
                <Diagnostic result={check.data.result} at={check.data.at} />
              )}
            </div>
          )}
          {data.state === 'active' ? (
            <Active key={data.policyId} data={data} busy={busy} run={change.mutate} />
          ) : (
            <Setup
              key={data.destination}
              self={data.self}
              busy={busy || !data.configured}
              run={change.mutate}
            />
          )}
        </>
      )}
    </section>
  )
}

type Controls = { busy: boolean; run: (input: Change) => void }

function Active({
  data,
  busy,
  run,
}: Controls & { data: Extract<AssistantSettings, { state: 'active' }> }) {
  const [confirmed, setConfirmed] = useState(false)
  const flag = (on: boolean) => (on ? m.enabled() : m.disabled())
  const rows = [
    [m.assistant_group_until(), formatDateTime(data.expiresAt)],
    [m.assistant_group_authors(), data.authors],
    [m.assistant_group_collected(), data.collected],
    [m.assistant_group_covered(), data.covered],
    [m.assistant_group_pending(), data.pending],
    [m.assistant_group_blocked(), data.blocked],
    [m.assistant_group_extract(), data.timeZone ?? m.disabled()],
    [m.assistant_group_metadata(), flag(data.metadata)],
    [m.assistant_group_media(), flag(data.media)],
    [m.assistant_group_answers(), flag(data.mediaAnswers)],
  ] as const
  return (
    <div className="grid gap-3">
      <dl className="grid gap-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-3">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="break-all">{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        {!data.owner
          ? m.assistant_group_other()
          : data.texts
            ? m.assistant_group_how()
            : m.assistant_group_empty()}
      </p>
      {data.owner && (data.pending > 0 || data.blocked > 0) && (
        <Button
          type="button"
          disabled={busy || !data.configured}
          variant="outline"
          onClick={() => run({ action: 'conversation-retry', policyId: data.policyId })}
        >
          {m.assistant_group_retry()}
        </Button>
      )}
      <p className="border-t pt-3">{m.assistant_group_warning()}</p>
      <label className="flex items-center gap-2">
        <Checkbox checked={confirmed} disabled={busy} onCheckedChange={setConfirmed} />
        {m.assistant_group_confirm()}
      </label>
      <Button
        type="button"
        variant="destructive"
        disabled={busy || !confirmed}
        onClick={() => {
          setConfirmed(false)
          run({ action: 'conversation-disable', policyId: data.policyId })
        }}
      >
        {m.assistant_group_stop()}
      </Button>
    </div>
  )
}

function Setup({ self, busy, run }: Controls & { self?: string }) {
  const [ids, setIds] = useState('')
  const [consent, setConsent] = useState(false)
  const [extract, setExtract] = useState(true)
  const [metadata, setMetadata] = useState(false)
  const [media, setMedia] = useState(false)
  const [answers, setAnswers] = useState(false)
  const authors = [...new Set(ids.split(/[\s,，]+/).filter(Boolean))]
  const valid =
    authors.length > 0 && authors.length <= 50 && authors.every((id) => /^U[0-9a-f]{32}$/i.test(id))
  return (
    <form
      className="grid gap-3"
      onChange={(e) => {
        if (
          e.target instanceof HTMLTextAreaElement ||
          (e.target instanceof HTMLInputElement && e.target.type !== 'checkbox')
        )
          setConsent(false)
      }}
      onSubmit={(event) => {
        event.preventDefault()
        if (!valid || !consent || busy) return
        const form = new FormData(event.currentTarget)
        const raw = form.get('notice')
        const zone = form.get('zone')
        const notice = typeof raw === 'string' ? raw.trim() : ''
        if (!notice) return
        setConsent(false)
        run({
          action: 'conversation-enable',
          authors,
          notice,
          retentionHours: Number(form.get('hours')),
          membersNotifiedAndAuthorized: true,
          ...(extract && typeof zone === 'string' && { candidateTimeZone: zone.trim() }),
          collectAttachmentMetadata: metadata,
          processAttachmentContent: extract && media,
          includeMediaInAnswers: extract && media && answers,
        })
      }}
    >
      <p>{m.assistant_group_intro()}</p>
      <label className="grid gap-1">
        {m.assistant_group_ids()}
        <Textarea
          required
          value={ids}
          aria-invalid={!!ids && !valid}
          onChange={(e) => setIds(e.target.value)}
        />
      </label>
      <p className="text-muted-foreground">{m.assistant_group_hint()}</p>
      {!self && <p className="text-muted-foreground">{m.assistant_group_lookup()}</p>}
      {self && (
        <Button
          type="button"
          variant="outline"
          disabled={authors.includes(self)}
          onClick={() => {
            setConsent(false)
            setIds([...authors, self].join('\n'))
          }}
        >
          {m.assistant_group_self()}
        </Button>
      )}
      <label className="grid gap-1">
        {m.assistant_group_hours()}
        <Input name="hours" type="number" required min={1} max={168} defaultValue={24} />
      </label>
      <label className="flex items-center gap-2">
        <Switch
          checked={extract}
          onCheckedChange={(on) => {
            setConsent(false)
            setExtract(on)
            setMedia(false)
            setAnswers(false)
          }}
        />
        {m.assistant_group_extract()}
      </label>
      {extract && (
        <label className="grid gap-1">
          {m.assistant_group_zone()}
          <Input name="zone" required maxLength={80} defaultValue="Asia/Taipei" />
        </label>
      )}
      <label className="flex items-center gap-2">
        <Switch
          checked={metadata}
          onCheckedChange={(v) => {
            setConsent(false)
            setMetadata(v)
          }}
        />
        {m.assistant_group_metadata()}
      </label>
      {extract && (
        <label className="flex items-center gap-2">
          <Switch
            checked={media}
            onCheckedChange={(v) => {
              setConsent(false)
              setMedia(v)
              setAnswers(false)
            }}
          />
          {m.assistant_group_media()}
        </label>
      )}
      {media && (
        <label className="flex items-center gap-2">
          <Switch
            checked={answers}
            onCheckedChange={(v) => {
              setConsent(false)
              setAnswers(v)
            }}
          />
          {m.assistant_group_answers()}
        </label>
      )}
      <label className="grid gap-1">
        {m.assistant_group_notice()}
        <Input required name="notice" pattern=".*[^ ].*" maxLength={300} />
      </label>
      <label className="flex items-start gap-2">
        <Checkbox className="mt-1" checked={consent} onCheckedChange={setConsent} />
        {m.assistant_group_consent()}
      </label>
      <Button type="submit" disabled={busy || !valid || !consent}>
        {m.assistant_group_enable()}
      </Button>
    </form>
  )
}

function Diagnostic({ result, at }: { result: AssistantCheck; at: number }) {
  const { model, outcome } = result
  const passed = outcome === 'passed'
  const unknown = m.assistant_check_unknown()
  const reasons: Record<AssistantCheck['outcome'], string> = {
    passed: '',
    'missing-key': m.assistant_group_key(),
    authentication: m.assistant_check_auth(),
    permission: m.assistant_check_denied(),
    'model-unavailable': m.assistant_check_model_error(),
    quota: m.assistant_check_insufficient(),
    'rate-limit': m.assistant_check_rate(),
    'invalid-output': m.assistant_check_invalid(),
    unavailable: m.assistant_check_unavailable(),
    timeout: m.assistant_check_timeout(),
  }
  const rows = [
    [
      m.assistant_check_key(),
      passed
        ? m.assistant_check_valid()
        : outcome === 'authentication' || outcome === 'missing-key'
          ? m.assistant_check_fail()
          : unknown,
    ],
    [
      m.assistant_check_model() + ' · ' + model,
      passed
        ? m.assistant_check_accessible()
        : outcome === 'model-unavailable'
          ? m.assistant_check_fail()
          : unknown,
    ],
    [
      m.assistant_check_quota(),
      passed
        ? m.assistant_check_enough()
        : outcome === 'quota'
          ? m.assistant_check_fail()
          : unknown,
    ],
    [
      m.assistant_check_inference(),
      passed
        ? m.assistant_check_success()
        : outcome === 'timeout' || outcome === 'unavailable'
          ? unknown
          : m.assistant_check_fail(),
    ],
  ] as const
  return (
    <div role="status" className="grid gap-2">
      <p className="text-muted-foreground">
        {m.assistant_check_time()} · {formatDateTime(at)}
      </p>
      <dl className="grid gap-1">
        {rows.map(([name, value]) => (
          <div key={name} className="flex flex-wrap justify-between gap-x-2">
            <dt>{name}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {!passed && <p>{reasons[outcome]}</p>}
    </div>
  )
}
