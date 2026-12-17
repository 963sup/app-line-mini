import { useEffect, useState } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '../../feedback/failure-text'
import {
  RepositoryCheckInButtons,
  useOwnParticipation,
  useParticipationDiscovery,
} from '../../features/repository/actions'
import { HumanPanel } from '../../features/resource'
import { useWorkPreference } from '../../features/account/profile'
import { participationTargets } from './selection'
import type { Candidate, QuickParticipationIntent, Target } from './selection'

type Props = {
  subject: string
  intent: QuickParticipationIntent
  onConfirmed: (target: Candidate) => void
}

/** Freeze the chosen source before mounting a command; discovery never submits a write. */
export function QuickParticipation(props: Props) {
  const [target, choose] = useState<Target>()
  const [switching, switchTarget] = useState(false)
  const { query, change } = useWorkPreference(props.subject, props.intent === 'check-in')
  const preference = query.isError ? undefined : query.data
  const current = preference?.target
  const selected =
    current &&
    target &&
    current.repositoryId === target.repositoryId &&
    current.ownerGeneration === target.ownerGeneration
  return target ? (
    <>
      <Operation {...props} target={target} />
      {props.intent === 'check-in' && (
        <>
          {preference?.invalidated && <p role="status">{m.work_invalid()}</p>}
          {preference && (
            <Button
              variant="outline"
              disabled={change.isPending || query.isFetching}
              onClick={() =>
                change.mutate(
                  selected
                    ? null
                    : {
                        repositoryId: target.repositoryId,
                        ownerGeneration: target.ownerGeneration,
                      },
                )
              }
            >
              {selected ? m.work_clear() : m.work_set()}
            </Button>
          )}
          {(query.isError || change.isError) && (
            <p role="alert">
              {m.human_unknown()}{' '}
              <Button
                onClick={() => {
                  change.reset()
                  void query.refetch()
                }}
              >
                {m.retry()}
              </Button>
            </p>
          )}
        </>
      )}
      {(props.intent === 'review' || props.intent === 'check-in') && (
        <Button
          variant="outline"
          onClick={() => {
            switchTarget(true)
            choose(undefined)
          }}
        >
          {m.select_repository()}
        </Button>
      )}
    </>
  ) : (
    <Discovery
      preferred={switching ? undefined : current}
      waiting={props.intent === 'check-in' && (query.isPending || query.isFetching)}
      subject={props.subject}
      intent={props.intent}
      choose={choose}
    />
  )
}

function Discovery({
  subject,
  intent,
  choose,
  preferred,
  waiting,
}: {
  preferred?: { repositoryId: string; ownerGeneration: number } | null
  waiting: boolean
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
    plan?.status === 'ok' && !waiting
      ? plan.candidates.length === 1
        ? plan.candidates[0]
        : intent === 'check-in' && preferred
          ? plan.candidates.find(
              (c) =>
                c.repositoryId === preferred.repositoryId &&
                c.ownerGeneration === preferred.ownerGeneration,
            )
          : undefined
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
    waiting ||
    eligible.isPending ||
    eligible.isFetching ||
    (pairing && (active.isPending || active.isFetching))
  )
    return <p role="status">{m.human_loading()}</p>
  if (!plan || plan.status === 'denied') return <p role="alert">{m.human_denied()}</p>
  if (plan.status === 'unavailable' || plan.status === 'conflict')
    return (
      <div role="alert">
        {plan.status === 'conflict' ? m.human_conflict() : m.human_unknown()}{' '}
        <Button
          onClick={() => {
            void active.refetch()
            void eligible.refetch()
          }}
        >
          {m.retry()}
        </Button>
      </div>
    )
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
  intent: 'movement' | 'break' | 'leave' | 'correction'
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
  return (
    <HumanPanel
      subject={subject}
      ownerId={target.ownerId}
      repositoryId={target.repositoryId}
      generation={target.ownerGeneration}
      sessions={data.sessions.filter((row) => row.subject === subject)}
      intent={intent}
      onConfirmed={onConfirmed}
    />
  )
}
