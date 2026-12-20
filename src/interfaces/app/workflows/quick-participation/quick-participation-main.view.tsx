import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '../../feedback/feedback-failure-text.model'
import {
  RepositoryCheckInButtons,
  SessionList,
  useOwnParticipation,
  useParticipationDiscovery,
} from '../../features/repository/actions/repository-actions.entry'
import { HumanPanel } from '../../features/resource/human/resource-human.entry'
import { participationTargets } from './quick-participation-participation-targets.model'
import type {
  QuickParticipationIntent,
  Target,
} from './quick-participation-participation-targets.model'

type Props = {
  repositoryId?: string
  subject: string
  intent: QuickParticipationIntent
  onConfirmed: (target: Target) => void
}

/** Freeze the chosen source before mounting a command; discovery never submits a write. */
export function QuickParticipation(props: Props) {
  const [target, choose] = useState<Target>()
  return target ? (
    <>
      <Operation {...props} target={target} />
      {(props.intent === 'movement' || props.intent === 'review' || props.intent === 'history') && (
        <Button variant="outline" onClick={() => choose(undefined)}>
          {m.select_repository()}
        </Button>
      )}
    </>
  ) : (
    <Discovery
      repositoryId={props.repositoryId}
      subject={props.subject}
      intent={props.intent}
      choose={choose}
    />
  )
}

function Discovery({
  repositoryId,
  subject,
  intent,
  choose,
}: {
  subject: string
  intent: QuickParticipationIntent
  repositoryId?: string
  choose: (target: Target) => void
}) {
  const pairing =
    intent === 'cancel-movement' ||
    intent === 'movement' ||
    intent === 'check-in' ||
    intent === 'check-out'
  const { active, eligible } = useParticipationDiscovery(subject, pairing)
  const plan =
    eligible.data?.status === 'ok'
      ? participationTargets(intent, eligible.data.repositories, active.data, repositoryId)
      : undefined
  const only =
    plan?.status === 'ok' && plan.candidates.length === 1 && intent !== 'movement'
      ? plan.candidates[0]
      : undefined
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
  if ((intent === 'movement' || intent === 'check-in') && active.data?.status === 'cancel-only')
    return (
      <>
        <p role="alert">{m.quick_no_source()}</p>
        <Link to="/quick/participation" search={{ action: 'cancel-movement' }}>
          {m.move_cancel()}
        </Link>
      </>
    )
  if (!plan || plan.status === 'denied') return <p role="alert">{m.human_denied()}</p>
  if (plan.status === 'no-movement') return <p role="status">{m.move_none()}</p>
  if (plan.status === 'active') return <p role="status">{m.check_in_active_elsewhere()}</p>
  if (plan.status === 'no-active') return <p role="status">{m.quick_no_active()}</p>
  if (plan.status === 'no-source') return <p role="status">{m.quick_no_source()}</p>
  if (only) return <p role="status">{m.human_loading()}</p>
  return (
    <div className="grid gap-2">
      <p>
        {intent === 'movement'
          ? active.data?.status === 'moving'
            ? m.move_arrive()
            : m.move_choose()
          : m.select_repository()}
      </p>
      {intent === 'movement' && active.data?.status === 'moving' && active.data.origin && (
        <Link to="/quick/participation" search={{ action: 'cancel-movement' }}>
          {m.move_cancel()}
        </Link>
      )}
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
  if (target.origin) {
    const origin = target.origin
    return (
      <section className="grid gap-3">
        <h2>
          {origin.name} → {target.name}
        </h2>
        <p>{m.move_notice()}</p>
        <RepositoryCheckInButtons
          subject={subject}
          ownerId={origin.ownerId}
          repositoryId={origin.repositoryId}
          archived={false}
          intent="check-out"
          expectedGeneration={origin.ownerGeneration}
          expectedSessionId={origin.sessionId}
          destination={{
            ownerId: target.ownerId,
            repositoryId: target.repositoryId,
            ownerGeneration: target.ownerGeneration,
          }}
          onConfirmed={confirm}
        />
      </section>
    )
  }
  return (
    <section className="grid gap-3">
      <h2 className="font-semibold">{target.name}</h2>
      <p className="text-sm break-all">{target.ownerId}</p>
      {target.arrival && <p>{m.move_arrive()}</p>}
      {intent === 'movement' || intent === 'check-in' || intent === 'check-out' ? (
        <RepositoryCheckInButtons
          subject={subject}
          ownerId={target.ownerId}
          repositoryId={target.repositoryId}
          archived={false}
          intent={intent === 'movement' ? 'check-in' : intent}
          expectedGeneration={target.ownerGeneration}
          expectedSessionId={target.sessionId}
          expectedMovementId={target.movementId}
          onConfirmed={confirm}
        />
      ) : intent === 'review' || intent === 'cancel-movement' ? (
        <HumanPanel
          subject={subject}
          ownerId={target.ownerId}
          repositoryId={target.repositoryId}
          generation={target.ownerGeneration}
          sessions={[]}
          intent={intent}
          movementId={target.movementId}
          onConfirmed={intent === 'cancel-movement' ? confirm : undefined}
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
  intent: 'history' | 'break' | 'leave' | 'correction'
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
