import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useRepositoryList } from './repository-directory-query.model'
import type { ReactElement } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Plus } from 'lucide-react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { ReadFailure } from '@/interfaces/app/feedback/feedback-read-failure.view'
import { RepositoryCreateForm } from './repository-create-form.view'
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '../../../../shadcn/components/ui/sidebar'

type SidebarProps = {
  ownerId: string
  ownerName: string
  subject: string
  renderLink: (id: string) => ReactElement
  listLink: ReactElement
  openRepository: (id: string) => Promise<void>
}

export default function SidebarRepositories({
  ownerId,
  ownerName,
  subject,
  renderLink,
  listLink,
  openRepository,
}: SidebarProps) {
  const directory = useRepositoryList(subject, ownerId)
  const { setOpenMobile } = useSidebar()
  const { data, error, isError, refetch } = directory
  const allowed = !isError && data?.canCreate === true
  const empty = data?.repositories.length === 0
  const createLabel = m.create_repository()
  return (
    <SidebarGroup aria-label={m.repository_alt()}>
      <SidebarGroupLabel render={listLink}>{m.repository_alt()}</SidebarGroupLabel>
      {isError && <ReadFailure message={failureText(error)} onRetry={() => void refetch()} />}
      <SidebarMenu>
        {data?.repositories.map((entry) => (
          <SidebarMenuItem key={entry.id}>
            <SidebarMenuButton render={renderLink(entry.id)}>{entry.name}</SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
      {allowed && (
        <RepositoryCreateForm
          ownerId={ownerId}
          ownerName={ownerName}
          subject={subject}
          trigger={
            empty ? (
              <Button
                size="sm"
                variant="ghost"
                className="w-fit justify-start"
                aria-label={createLabel}
              />
            ) : (
              <SidebarGroupAction
                aria-label={createLabel}
                title={createLabel}
                className="top-2.5"
              />
            )
          }
          label={
            <>
              <Plus />
              {empty && m.create_first_repository()}
            </>
          }
          onCreated={async (id) => {
            setOpenMobile(false)
            await openRepository(id)
          }}
        />
      )}
    </SidebarGroup>
  )
}
