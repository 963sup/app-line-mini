import { Link } from '@tanstack/react-router'
import { failureText } from '../../../integrations/http/failure-text'
import { useRepositoryList } from './repository-directory'
import { useState, type ReactElement } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { repositoryListOptions, writeRepository } from './repository-queries'
import { RepositoryAccessSettings } from './repository-access'
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '../../../shadcn/components/ui/sidebar'

export function SidebarRepositories({
  ownerId,
  subject,
  renderLink,
  onAccessChanged,
}: {
  ownerId: string
  subject: string
  renderLink: (id: string) => ReactElement
  onAccessChanged?: () => Promise<void>
}) {
  const client = useQueryClient()
  const options = repositoryListOptions(subject, ownerId)
  const { data, error, isError, refetch } = useRepositoryList(subject, ownerId)
  const allowed = ownerId === subject || (!isError && data?.canCreate === true)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const change = useMutation({
    mutationFn: (name: string) => writeRepository(ownerId, subject, { action: 'create', name }),
    onSuccess: () => {
      setCreating(false)
      setName('')
      if (ownerId !== subject) return client.invalidateQueries({ queryKey: options.queryKey })
    },
  })
  const busy = change.isPending

  if (data === null) return null
  return (
    <SidebarGroup aria-label="Repositories">
      <SidebarGroupLabel render={<Link to="/repositories/$ownerId" params={{ ownerId }} />}>Repositories</SidebarGroupLabel>
      {allowed && ownerId.startsWith('organization:') && (
        <RepositoryAccessSettings
          organizationId={ownerId}
          subject={subject}
          onAccessChanged={onAccessChanged}
        />
      )}
      {isError && (
        <p role="alert">
          {failureText(error)}{' '}
          <button type="button" onClick={() => void refetch()}>
            重試
          </button>
        </p>
      )}
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      <SidebarMenu>
        {data?.repositories.map((entry) => (
          <SidebarMenuItem key={entry.id}>
            <SidebarMenuButton render={renderLink(entry.id)}>{entry.name}</SidebarMenuButton>
          </SidebarMenuItem>
        ))}
      </SidebarMenu>
      {allowed && (
        <button
          type="button"
          className="px-2 py-1 text-left text-sm"
          aria-expanded={creating}
          disabled={busy}
          onClick={() => {
            change.reset()
            setCreating(!creating)
          }}
        >
          建立 Repository
        </button>
      )}
      {allowed && creating && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (allowed && !busy && name.trim()) change.mutate(name.trim())
          }}
          className="grid gap-2 px-2 py-1"
        >
          <label>
            程式庫名稱
            <input
              autoFocus
              required
              maxLength={512}
              value={name}
              disabled={busy}
              onChange={(event) => setName(event.target.value)}
              className="w-full rounded border px-2 py-1"
            />
          </label>
          <button type="submit" disabled={busy || !name.trim()}>
            建立
          </button>
        </form>
      )}
    </SidebarGroup>
  )
}
