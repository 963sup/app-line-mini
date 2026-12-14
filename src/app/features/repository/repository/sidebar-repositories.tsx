import * as m from '@/app/i18n/generated/messages.js'
import { useRepositoryList } from './repository-directory'
import type { ReactElement } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { Plus } from 'lucide-react'
import { failureText } from '@/app/feedback/failure-text'
import { RepositoryCreateForm } from './repository-create-form'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupAction,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from '../../../../shadcn/components/ui/sidebar'

export function SidebarRepositories({
  ownerId,
  ownerName,
  subject,
  renderLink,
  listLink,
  openRepository,
}: {
  ownerId: string
  ownerName: string
  subject: string
  renderLink: (id: string) => ReactElement
  listLink: ReactElement
  openRepository: (id: string) => Promise<void>
}) {
  const { setOpenMobile } = useSidebar()
  const { data, error, isError, refetch } = useRepositoryList(subject, ownerId)
  const allowed = ownerId === subject || (!isError && data?.canCreate === true)
  if (data === null) return null
  const empty = data?.repositories.length === 0
  const createLabel = m.create_repository()
  return (
    <SidebarGroup aria-label={m.repository_alt()}>
      <SidebarGroupLabel render={listLink}>{m.repository_alt()}</SidebarGroupLabel>
      {isError && (
        <p role="alert">
          {failureText(error)}{' '}
          <Button size="sm" variant="outline" type="button" onClick={() => void refetch()}>
            {m.retry()}
          </Button>
        </p>
      )}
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
