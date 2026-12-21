import { Link, createFileRoute, notFound, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { CheckoutTime } from '../../features/workforce/attendance/workforce-attendance.entry'
import {
  QuickParticipation,
  participationIntents,
} from '../../features/workforce/quick/workforce-quick.entry'
import type { QuickParticipationIntent } from '../../features/workforce/quick/workforce-quick.entry'
import { returnToLine } from '../../features/iam/launch/iam-launch.entry'

export const Route = createFileRoute('/_mini-app/quick/participation')({
  validateSearch: (raw): { action?: QuickParticipationIntent; repositoryId?: string } => ({
    repositoryId: typeof raw.repositoryId === 'string' ? raw.repositoryId : undefined,
    action: participationIntents.find((intent) => intent === raw.action),
  }),
  beforeLoad: ({ search }) => {
    if (!search.action) throw notFound()
  },
  component: Page,
})

function Page() {
  const session = useMiniAppContext()
  const { action, repositoryId } = Route.useSearch()
  if (!session || !action) return <p>{m.sign_in_required()}</p>
  return (
    <ParticipationPage
      key={JSON.stringify([session.account.id, action, repositoryId])}
      repositoryId={repositoryId}
      subject={session.account.id}
      intent={action}
    />
  )
}

function ParticipationPage({
  repositoryId,
  subject,
  intent,
}: {
  repositoryId?: string
  subject: string
  intent: QuickParticipationIntent
}) {
  const [confirmed, setConfirmed] = useState<{
    ownerId: string
    repositoryId: string
    name: string
    sessionId?: string
    origin?: { ownerId: string; repositoryId: string; sessionId: string }
  }>()
  const navigate = useNavigate()
  const titles = {
    'check-in': m.check_in,
    'check-out': m.check_out,
    movement: m.human_movement,
    'cancel-movement': m.move_cancel,
    break: m.human_break,
    leave: m.human_leave,
    correction: m.human_correction,
    review: m.approvals,
    history: m.my_activity_records,
  }
  return (
    <section className="grid gap-4">
      <h1>{titles[intent]()}</h1>
      {intent === 'review' && <Link to="/finance/approvals">{m.quick_finance_review()}</Link>}
      {confirmed ? (
        <>
          <p role="status">
            {intent === 'cancel-movement' ? m.move_cancelled() : m.operation_completed()} ·{' '}
            {confirmed.name}
          </p>
          {confirmed.origin ? (
            <CheckoutTime subject={subject} {...confirmed.origin} />
          ) : (
            intent === 'check-out' &&
            confirmed.sessionId && (
              <CheckoutTime
                subject={subject}
                ownerId={confirmed.ownerId}
                repositoryId={confirmed.repositoryId}
                sessionId={confirmed.sessionId}
              />
            )
          )}
          {confirmed.origin && (
            <>
              <Link to="/quick/participation" search={{ action: 'check-in' }}>
                {m.move_arrive()}
              </Link>
              <Link
                to="/quick/participation"
                search={{ action: 'cancel-movement', repositoryId: confirmed.origin.repositoryId }}
              >
                {m.move_cancel()}
              </Link>
            </>
          )}
          <Link
            to="/repositories/$ownerId/$repositoryId/actions/activity"
            params={{
              ownerId: confirmed.origin?.ownerId ?? confirmed.ownerId,
              repositoryId: confirmed.origin?.repositoryId ?? confirmed.repositoryId,
            }}
          >
            {m.my_activity_records()}
          </Link>
        </>
      ) : (
        <QuickParticipation
          repositoryId={repositoryId}
          subject={subject}
          intent={intent}
          onConfirmed={setConfirmed}
        />
      )}
      <Button
        variant="outline"
        onClick={() => {
          if (!returnToLine()) void navigate({ to: '/home' })
        }}
      >
        {m.quick_return()}
      </Button>
    </section>
  )
}
