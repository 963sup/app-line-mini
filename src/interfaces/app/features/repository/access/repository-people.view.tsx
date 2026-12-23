import { useRepository } from '../repository-use-repository.model'
import * as navMsg from '@/interfaces/app/i18n/generated/messages.js'
import { Search } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { Badge } from '@/interfaces/shadcn/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/interfaces/shadcn/components/ui/avatar'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import type { AccessResult } from './repository-access-operations.model'
import { repositoryAccessOptions } from './repository-access-operations.model'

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
  const access = useRepository().useView(
    'access',
    repositoryAccessOptions(subject, ownerId, repositoryId),
  )
  if (access.isError) return <p role="alert">{failureText(access.error)}</p>
  if (access.isPending) return <p role="status">{navMsg.insight_loading_people()}</p>
  return <RepositoryPeopleList data={access.data} renderPerson={renderPerson} />
}

/** Share the authorized roster. Only access settings supplies a grant action. */
export function RepositoryPeopleList({
  data,
  renderPerson,
  renderAction,
}: {
  data: AccessResult<'inspect-direct'>
  renderPerson: (uid: string, name: string) => ReactNode
  renderAction?: (uid: string) => ReactNode
}) {
  const [search, setSearch] = useState('')
  const [outsideOnly, setOutsideOnly] = useState(false)
  const sourceLabels = {
    owner: navMsg.repo_owner_source(),
    direct: navMsg.repo_direct_source(),
    base: navMsg.repo_base_source(),
    team: navMsg.teams_nav(),
    internal: navMsg.repo_internal(),
  }
  const roles = repositoryRoleLabels()
  const needle = search.trim().toLowerCase()
  const people = data.effectiveAccess.filter(
    ({ uid, displayName, outsideCollaborator }) =>
      (!outsideOnly || outsideCollaborator) &&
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
            aria-label={navMsg.insight_find_person()}
            className="pl-9"
            placeholder={navMsg.insight_find_person()}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div
          role="group"
          aria-label={navMsg.insight_filter_people()}
          className="flex flex-wrap gap-1"
        >
          <Button
            size="sm"
            variant={outsideOnly ? 'outline' : 'default'}
            aria-pressed={!outsideOnly}
            onClick={() => setOutsideOnly(false)}
          >
            {navMsg.insight_everyone()} ({data.effectiveAccess.length})
          </Button>
          <Button
            size="sm"
            variant={outsideOnly ? 'default' : 'outline'}
            aria-pressed={outsideOnly}
            onClick={() => setOutsideOnly(true)}
          >
            {navMsg.outside_collaborators_nav()} (
            {data.effectiveAccess.filter((person) => person.outsideCollaborator).length})
          </Button>
        </div>
      </div>
      <div className="resource-list overflow-hidden">
        <p
          aria-live="polite"
          className="border-b bg-muted/45 px-4 py-3 text-sm text-muted-foreground"
        >
          {needle || outsideOnly
            ? navMsg.insight_people_matched({ count: people.length })
            : navMsg.insight_people_count({ count: people.length })}
        </p>
        {people.length ? (
          <ul aria-label={navMsg.insight_people_access()}>
            {people.map(({ uid, role, displayName, avatarUrl, sources, outsideCollaborator }) => {
              const name = displayName || navMsg.unknown()
              return (
                <li key={uid} className="resource-list-row flex flex-wrap items-center gap-3">
                  <Avatar size="lg">
                    {avatarUrl && (
                      <AvatarImage src={avatarUrl} alt="" referrerPolicy="no-referrer" />
                    )}
                    <AvatarFallback>{Array.from(name)[0]?.toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1 basis-32 break-words">
                    {renderPerson(uid, name)}
                    <p className="text-sm text-muted-foreground">
                      {outsideCollaborator && (
                        <span className="me-2 rounded-full border px-2 py-0.5 text-xs">
                          {navMsg.repo_outside_collaborator()}
                        </span>
                      )}
                      <span>{navMsg.repo_sources()} · </span>
                      {sources
                        .map((source) =>
                          source.teamId
                            ? (data.teams.find((team) => team.id === source.teamId)?.name ??
                              source.teamId)
                            : sourceLabels[source.source],
                        )
                        .join('、')}
                    </p>
                  </div>
                  <Badge variant="secondary">{roles[role]}</Badge>
                  {renderAction?.(uid)}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-4 py-3 text-sm text-muted-foreground">{navMsg.insight_no_people()}</p>
        )}
      </div>
    </div>
  )
}

export function repositoryRoleLabels() {
  return {
    read: navMsg.repo_role_read(),
    triage: navMsg.repo_role_triage(),
    write: navMsg.repo_role_write(),
    maintain: navMsg.repo_role_maintain(),
    admin: navMsg.repo_role_admin(),
  }
}
