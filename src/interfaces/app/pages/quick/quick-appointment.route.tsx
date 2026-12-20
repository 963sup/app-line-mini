import { createFileRoute, useNavigate } from '@tanstack/react-router'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { RepositoryOperationScope } from '../../workflows/repository/repository-public.entry'
import { Appointments } from '../../features/repository/actions/repository-actions.entry'
import { returnToLine } from '../../features/iam/launch/iam-launch.entry'

export const Route = createFileRoute('/_mini-app/quick/appointment')({
  validateSearch: (raw): { ownerId?: string; repositoryId?: string } => ({
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : undefined,
    repositoryId: typeof raw.repositoryId === 'string' ? raw.repositoryId : undefined,
  }),
  component: Page,
})
function Page() {
  const session = useMiniAppContext()
  const target = Route.useSearch()
  const navigate = useNavigate()
  if (!session) return <p>{m.sign_in_required()}</p>
  const subject = session.account.id
  return (
    <section className="grid gap-4">
      <h1>{m.appointment_title()}</h1>
      <RepositoryOperationScope
        key={JSON.stringify([subject, target])}
        subject={subject}
        owners={session.resourceOwners}
        defaultOwner={target.ownerId ?? session.selected?.id ?? subject}
        defaultRepository={target.repositoryId}
        render={({ ownerId, repositoryId }) => (
          <Appointments scope={{ subject, ownerId, repositoryId }} />
        )}
      />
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
