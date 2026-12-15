import type { RepositoryItemLocation } from '../../../contexts/repository/contracts/client'
import { itemLocation, publicItemLocation } from './repository-item'
import type { ItemSection } from './repository-item'
import type { ReactNode, Ref } from 'react'
import { Link } from '@tanstack/react-router'
import { useMiniAppContext } from './mini-app-context'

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
