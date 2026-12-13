import * as navMsg from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { failureText } from '@/app/feedback/failure-text'
import { Avatar, AvatarFallback, AvatarImage } from '@/shadcn/components/ui/avatar'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { repositoryAccessOptions } from './named-access-query'

export function RepositoryPeople({
  subject,
  ownerId,
  repositoryId,
  renderPerson,
}: {
  subject: string
  ownerId: string
  repositoryId: string
  renderPerson: (uid: string, name: string) => ReactNode
}) {
  const [search, setSearch] = useState('')
  const [outsideOnly, setOutsideOnly] = useState(false)
  const access = useQuery(repositoryAccessOptions(subject, ownerId, repositoryId))
  const needle = search.trim().toLowerCase()
  const outside = new Set(access.data?.outsideCollaborators)
  const people = (access.data?.effectiveAccess ?? []).filter(
    ({ uid, displayName }) =>
      (!outsideOnly || outside.has(uid)) &&
      (uid.toLowerCase().includes(needle) || displayName?.toLowerCase().includes(needle)),
  )

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-56 max-w-full">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Find a user"
            className="pl-9"
            placeholder="Find a user"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div role="group" aria-label="Filter people" className="flex flex-wrap gap-1">
          <Button
            size="sm"
            variant={outsideOnly ? 'outline' : 'default'}
            aria-pressed={!outsideOnly}
            onClick={() => setOutsideOnly(false)}
          >
            Everyone
          </Button>
          <Button
            size="sm"
            variant={outsideOnly ? 'default' : 'outline'}
            aria-pressed={outsideOnly}
            onClick={() => setOutsideOnly(true)}
          >
            {navMsg.outside_collaborators_nav()}
          </Button>
        </div>
      </div>
      {access.isError ? (
        <p role="alert">{failureText(access.error)}</p>
      ) : access.isPending ? (
        <p role="status">Loading people…</p>
      ) : (
        <div className="resource-list overflow-hidden">
          <p
            aria-live="polite"
            className="border-b bg-muted/45 px-4 py-3 text-sm text-muted-foreground"
          >
            {people.length === 1 ? '1 person' : `${people.length} people`}{' '}
            {needle || outsideOnly
              ? people.length === 1
                ? 'matches your filters'
                : 'match your filters'
              : people.length === 1
                ? 'has access to this repository'
                : 'have access to this repository'}
          </p>
          {people.length ? (
            <ul aria-label="People with repository access">
              {people.map(({ uid, role, displayName, avatarUrl }) => {
                const name = displayName || uid
                return (
                  <li key={uid} className="resource-list-row flex items-center gap-3">
                    <Avatar size="lg">
                      {avatarUrl && (
                        <AvatarImage src={avatarUrl} alt="" referrerPolicy="no-referrer" />
                      )}
                      <AvatarFallback>{Array.from(name)[0]?.toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 flex-1 break-words">{renderPerson(uid, name)}</span>
                    <span className="text-sm text-muted-foreground capitalize">{role}</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm text-muted-foreground">No people found.</p>
          )}
        </div>
      )}
    </div>
  )
}
