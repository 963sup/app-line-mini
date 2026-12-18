import { useEffect, useState } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '../../feedback/failure-text'
import {
  RepositoryCheckInButtons,
  SessionList,
  useOwnParticipation,
  useParticipationDiscovery,
} from '../../features/repository/actions'
import { HumanPanel } from '../../features/resource/human'
import { participationTargets } from './participation-targets'
import type { Candidate, QuickParticipationIntent, Target } from './participation-targets'

type Props = {
  subject: string
  intent: QuickParticipationIntent
  onConfirmed: (target: Candidate) => void
}

/** Freeze the chosen source before mounting a command; discovery never submits a write. */
export function QuickParticipation(props: Props) {
  const [target, choose] = useState<Target>()
  return target ? (
    <>
      <Operation {...props} target={target} />
      {(props.intent === 'review' || props.intent === 'history') && (
        <Button variant="outline" onClick={() => choose(undefined)}>
          {m.select_repository()}
        </Button>
      )}
    </>
  ) : (
    <Discovery subject={props.subject} intent={props.intent} choose={choose} />
  )
}

function Discovery({
  subject,
  intent,
  choose,
}: {
  subject: string
  intent: QuickParticipationIntent
  choose: (target: Target) => void
}) {
  const pairing = intent === 'check-in' || intent === 'check-out'
  const { active, eligible } = useParticipationDiscovery(subject, pairing)
  const plan =
    eligible.data?.status === 'ok'
      ? participationTargets(intent, eligible.data.repositories, active.data)
      : undefined
  const only =
    plan?.status === 'ok' && plan.candidates.length === 1 ? plan.candidates[0] : undefined
  // Selection is not submission. Once chosen, the exact source and session survive subsequent cache refresh.
  useEffect(() => {
    if (only && !eligible.isFetching && (!pairing || !active.isFetching)) choose(only)
  }, [only, eligible.isFetching, pairing, active.isFetching, choose])
  if (eligible.isError || (pairing && active.isError))
    return (
      <div role="alert">
        {m.human_unknown()}{' '}
        <Button
          onClick={() => {
            void eligible.refetch()
            if (pairing) void active.refetch()
          }}
        >
          {m.retry()}
        </Button>
      </div>
    )
  if (
    eligible.isPending ||
    eligible.isFetching ||
    (pairing && (active.isPending || active.isFetching))
  )
    return <p role="status">{m.human_loading()}</p>
  if (!plan || plan.status === 'denied') return <p role="alert">{m.human_denied()}</p>
  if (plan.status === 'active') return <p role="status">{m.check_in_active_elsewhere()}</p>
  if (plan.status === 'no-active') return <p role="status">{m.quick_no_active()}</p>
  if (plan.status === 'no-source') return <p role="status">{m.quick_no_source()}</p>
  if (only) return <p role="status">{m.human_loading()}</p>
  return (
    <div className="grid gap-2">
      <p>{m.select_repository()}</p>
      {plan.candidates.map((c) => (
        <Button
          type="button"
          variant="outline"
          key={c.ownerId + '/' + c.repositoryId}
          onClick={() => choose(c)}
        >
          {c.name} · {c.ownerId}
        </Button>
      ))}
    </div>
  )
}

function Operation({ subject, intent, target, onConfirmed }: Props & { target: Target }) {
  const confirm = () => onConfirmed(target)
  return (
    <section className="grid gap-3">
      <h2 className="font-semibold">{target.name}</h2>
      <p className="text-sm break-all">{target.ownerId}</p>
      {intent === 'check-in' || intent === 'check-out' ? (
        <RepositoryCheckInButtons
          subject={subject}
          ownerId={target.ownerId}
          repositoryId={target.repositoryId}
          archived={false}
          intent={intent}
          expectedGeneration={target.ownerGeneration}
          expectedSessionId={target.sessionId}
          onConfirmed={confirm}
        />
      ) : intent === 'review' ? (
        <HumanPanel
          subject={subject}
          ownerId={target.ownerId}
          repositoryId={target.repositoryId}
          generation={target.ownerGeneration}
          sessions={[]}
          intent="review"
        />
      ) : (
        <HumanOperation subject={subject} intent={intent} target={target} onConfirmed={confirm} />
      )}
    </section>
  )
}

function HumanOperation({
  subject,
  intent,
  target,
  onConfirmed,
}: {
  subject: string
  intent: 'history' | 'movement' | 'break' | 'leave' | 'correction'
  target: Target
  onConfirmed: () => void
}) {
  const query = useOwnParticipation(subject, target.ownerId, target.repositoryId)
  const data = query.data
  if (query.isError)
    return (
      <div role="alert">
        {failureText(query.error)} <Button onClick={() => void query.refetch()}>{m.retry()}</Button>
      </div>
    )
  if (query.isPending) return <p role="status">{m.human_loading()}</p>
  if (
    !data ||
    data.status !== 'ok' ||
    !('sessions' in data) ||
    data.archived ||
    data.ownerGeneration !== target.ownerGeneration
  )
    return <p role="alert">{m.human_denied()}</p>
  const sessions = data.sessions.filter((row) => row.subject === subject)
  if (intent === 'history')
    return <SessionList data={{ sessions, canManage: false }} subject={subject} />
  return (
    <HumanPanel
      subject={subject}
      ownerId={target.ownerId}
      repositoryId={target.repositoryId}
      generation={target.ownerGeneration}
      sessions={sessions}
      intent={intent}
      onConfirmed={onConfirmed}
    />
  )
}
