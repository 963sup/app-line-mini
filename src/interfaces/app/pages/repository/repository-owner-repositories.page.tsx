import type { ComponentProps } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  RepositoryCreateForm,
  RepositoryRows,
  useRepositoryList,
} from '../../features/repository/repository-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

export function OwnerRepositoriesPage({
  ownerId,
  renderLink,
  create,
  dismissCreate,
  openRepository,
}: { ownerId: string } & {
  create?: boolean
  dismissCreate: () => void
  openRepository: (repositoryId: string) => Promise<void>
  renderLink: ComponentProps<typeof RepositoryRows>['renderLink']
}) {
  const miniApp = useMiniAppContext()
  if (!miniApp) return null
  return (
    <div className="grid min-w-0 gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1>{m.repositories()}</h1>
        <OwnerRepositoryCreate
          {...{ ownerId, create, dismissCreate, openRepository }}
          subject={miniApp.account.id}
        />
      </header>
      <RepositoryRows subject={miniApp.account.id} ownerId={ownerId} renderLink={renderLink} />
    </div>
  )
}

function OwnerRepositoryCreate({
  ownerId,
  subject,
  create,
  dismissCreate,
  openRepository,
}: {
  ownerId: string
  subject: string
  create?: boolean
  dismissCreate: () => void
  openRepository: (repositoryId: string) => Promise<void>
}) {
  const list = useRepositoryList(subject, ownerId)
  return subject === ownerId || list.data?.canCreate ? (
    <RepositoryCreateForm
      key={JSON.stringify([ownerId, create])}
      ownerId={ownerId}
      subject={subject}
      trigger={<Button size="sm" variant="outline" />}
      label="New repository"
      initialOpen={create}
      onDismiss={dismissCreate}
      onCreated={openRepository}
    />
  ) : create && !list.isPending ? (
    <p role="status">{m.account_cannot_create_repo()}</p>
  ) : null
}
