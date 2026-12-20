import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import { RepositoryOperationScope } from '../../workflows/repository/repository-public.entry'
import { IssueCreateForm } from '../../features/repository/issue/repository-issue.entry'
import { returnToLine } from '../../features/iam/launch/iam-launch.entry'

export const Route = createFileRoute('/_mini-app/quick/report')({ component: Page })
function Page() {
  const session = useMiniAppContext()
  if (!session) return <p>{m.sign_in_required()}</p>
  return <Report key={session.account.id} session={session} />
}
function Report({ session }: { session: NonNullable<ReturnType<typeof useMiniAppContext>> }) {
  const [target, choose] = useState<{ ownerId: string; repositoryId: string; name: string }>()
  const [confirmed, setConfirmed] = useState<{
    ownerId: string
    repositoryId: string
    number: number
  }>()
  const navigate = useNavigate()
  const subject = session.account.id
  return (
    <section className="grid gap-4">
      <h1>{m.quick_report()}</h1>
      {confirmed ? (
        <>
          <p role="status">{m.operation_completed()}</p>
          <Link
            to="/repositories/$ownerId/$repositoryId/issues/$issueNumber"
            params={{
              ownerId: confirmed.ownerId,
              repositoryId: confirmed.repositoryId,
              issueNumber: String(confirmed.number),
            }}
          >
            {m.create_issue()} #{confirmed.number}
          </Link>
        </>
      ) : target ? (
        <>
          <h2>{target.name}</h2>
          <IssueCreateForm
            subject={subject}
            ownerId={target.ownerId}
            repositoryId={target.repositoryId}
            startOpen
            onConfirmed={(number) => setConfirmed({ ...target, number })}
          />
        </>
      ) : (
        <RepositoryOperationScope
          subject={subject}
          owners={session.resourceOwners}
          defaultOwner={session.selected?.id ?? subject}
          render={({ ownerId, repositoryId, repository }) =>
            repository.archived ? (
              <p>{m.human_denied()}</p>
            ) : (
              <Button onClick={() => choose({ ownerId, repositoryId, name: repository.name })}>
                {m.quick_report()}
              </Button>
            )
          }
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
