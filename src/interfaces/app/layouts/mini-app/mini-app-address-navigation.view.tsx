import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { RepositoryItemLocation } from '../../../../contexts/collaboration/contracts/repository-client.api'
import { itemLocation, publicItemLocation } from './mini-app-repository-item-location.model'
import type { ItemSection } from './mini-app-repository-item-location.model'
import type { ReactNode, Ref } from 'react'
import { Link } from '@tanstack/react-router'
import { useMiniAppContext } from './mini-app-context.model'

const clearSelection = { workspace: undefined, team: undefined }

/** Use one address lookup per repository for its root and numbered links. Keep the ID link usable during lookup. */
export function RepositoryLink({
  params,
  section,
  ...props
}: (
  | { params: { ownerId: string; repositoryId: string }; section?: never }
  | { params: RepositoryItemLocation; section: ItemSection }
) & {
  children?: ReactNode
  className?: string
  ref?: Ref<HTMLAnchorElement>
}) {
  const { ownerId, repositoryId } = params
  const session = useMiniAppContext()
  const fallback = section ? (
    <Link {...props} {...itemLocation(section, params)} />
  ) : (
    <Link {...props} to="/repositories/$ownerId/$repositoryId" params={{ ownerId, repositoryId }} />
  )
  if (!session) return fallback
  return (
    <session.Address
      subject={session.account.id}
      target={{ kind: 'Repository', ownerId, id: repositoryId }}
    >
      {(address) => {
        if (!address?.slug) return fallback
        const { username, slug } = address
        if (section)
          return <Link {...props} {...publicItemLocation(username, slug, section, params.number)} />
        return (
          <Link
            {...props}
            to="/$username/$slug"
            params={{ username, slug }}
            search={clearSelection}
          />
        )
      }}
    </session.Address>
  )
}

/** Search results never derive public names from display text. */
export function AccountLink({
  kind,
  id,
  children,
  fallback,
}: {
  kind: 'Organization' | 'User'
  id: string
  children: ReactNode
  fallback: ReactNode
}) {
  const session = useMiniAppContext()
  if (!session) return fallback
  return (
    <session.Address subject={session.account.id} target={{ kind, id }}>
      {(address) =>
        address ? (
          <Link to="/$username" params={{ username: address.username }} search={clearSelection}>
            {children}
          </Link>
        ) : (
          fallback
        )
      }
    </session.Address>
  )
}

/** Resolve public handles in the existing batch. Accounts without a public username use their profile link. */
function RosterIdentity({ id }: { id: string }) {
  const session = useMiniAppContext()
  const fallback = (
    <Link to="/profile/$accountId" params={{ accountId: id }}>
      {session?.account.id === id ? session.account.displayName : m.unknown()}
    </Link>
  )
  if (!session) return fallback
  return (
    <session.Address subject={session.account.id} target={{ kind: 'User', id }}>
      {(address) =>
        address ? (
          <Link to="/$username" params={{ username: address.username }} search={clearSelection}>
            {address.displayName ||
              (session.account.id === id ? session.account.displayName : m.unknown())}
          </Link>
        ) : (
          fallback
        )
      }
    </session.Address>
  )
}
export function renderRosterIdentity(id: string) {
  return (
    <span data-person={id}>
      <RosterIdentity id={id} />
    </span>
  )
}
