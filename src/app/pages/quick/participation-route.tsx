import { Link, createFileRoute, notFound, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'
import { QuickParticipation } from '../../workflows/quick-participation'
import type { QuickParticipationIntent } from '../../workflows/quick-participation'
import { returnToLine } from '../../features/iam/launch'

const intents = [
  'check-in',
  'check-out',
  'movement',
  'break',
  'leave',
  'correction',
  'review',
  'history',
] as const
export const Route = createFileRoute('/_mini-app/quick/participation')({
  validateSearch: (raw): { action?: QuickParticipationIntent } => ({
    action: intents.find((intent) => intent === raw.action),
  }),
  beforeLoad: ({ search }) => {
    if (!search.action) throw notFound()
  },
  component: Page,
})

function Page() {
  const session = useMiniAppContext()
  const { action } = Route.useSearch()
  if (!session || !action) return <p>{m.sign_in_required()}</p>
  return (
    <ParticipationPage
      key={session.account.id + ':' + action}
      subject={session.account.id}
      intent={action}
    />
  )
}

function ParticipationPage({
  subject,
  intent,
}: {
  subject: string
  intent: QuickParticipationIntent
}) {
  const [confirmed, setConfirmed] = useState<{
    ownerId: string
    repositoryId: string
    name: string
  }>()
  const navigate = useNavigate()
  const titles = {
    'check-in': m.check_in,
    'check-out': m.check_out,
    movement: m.human_movement,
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
            {m.operation_completed()} · {confirmed.name}
          </p>
          <Link
            to="/repositories/$ownerId/$repositoryId/actions/activity"
            params={{ ownerId: confirmed.ownerId, repositoryId: confirmed.repositoryId }}
          >
            {m.my_activity_records()}
          </Link>
        </>
      ) : (
        <QuickParticipation subject={subject} intent={intent} onConfirmed={setConfirmed} />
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
