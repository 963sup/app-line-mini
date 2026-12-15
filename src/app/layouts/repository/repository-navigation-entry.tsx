export { settingsPanels, settingsSearch } from './settings-panels'
import { useMiniAppContext } from '../mini-app/mini-app-context'
import { createContext, useContext, type ReactNode } from 'react'
import {
  Link,
  useRouter,
  type UseNavigateResult,
  type NavigateOptions,
  type LinkComponentProps,
  type RegisteredRouter,
} from '@tanstack/react-router'
import { repositoryLinkMask } from './repository-path'
export {
  repositoryDetail,
  repositoryTabs,
  repositoryLocation,
  isRepositoryTab,
} from './repository-path'

/** Scoped to the active shell or the explicit destination of a cross-repository link. */
export const RepositoryNavigation = createContext<Parameters<typeof repositoryLinkMask>[0] | null>(
  null,
)

type MaskPath = NonNullable<ReturnType<typeof repositoryLinkMask>>['to']
type Target = { ownerId: string; repositoryId: string }

/** Resolve a destination with the session's shared batch reader. Never inherit another repository's names. */
export function RepositoryAddress({
  ownerId,
  repositoryId,
  children,
}: Target & { children: ReactNode }) {
  const session = useMiniAppContext()
  if (!session) return children
  return (
    <session.Address
      subject={session.account.id}
      target={{ kind: 'Repository', ownerId, id: repositoryId }}
    >
      {(address) => (
        <RepositoryNavigation.Provider
          value={
            address?.slug
              ? { ownerId, repositoryId, username: address.username, slug: address.slug }
              : null
          }
        >
          {children}
        </RepositoryNavigation.Provider>
      )}
    </session.Address>
  )
}

/** Use for links outside their destination shell. Retain the exact typed ID link during lookup or failure. */
export function RepositoryTargetLink<const To extends string>(
  props: LinkComponentProps<'a', RegisteredRouter, string, To, string, MaskPath> & {
    params: Target
  },
) {
  const { ownerId, repositoryId } = props.params
  return (
    <RepositoryAddress ownerId={ownerId} repositoryId={repositoryId}>
      <RepositoryNavLink<To> {...props} />
    </RepositoryAddress>
  )
}

/** Keep native typed links, active tab matching and the existing ID destination. */
export function RepositoryNavLink<const To extends string>(
  props: LinkComponentProps<'a', RegisteredRouter, string, To, string, MaskPath>,
) {
  const names = useContext(RepositoryNavigation)
  const router = useRouter()
  const mask = names
    ? repositoryLinkMask(
        names,
        router.buildLocation<RegisteredRouter, To, string, string, MaskPath>({
          ...props,
          leaveParams: false,
        }),
      )
    : undefined
  return (
    <Link<RegisteredRouter, string, To, string, MaskPath> {...Object.assign({}, props, { mask })} />
  )
}

/** Keep branch and filter changes on the same public path, including browser history. */
export function useRepositoryNavigate<From extends string>(navigate: UseNavigateResult<From>) {
  const names = useContext(RepositoryNavigation)
  const router = useRouter()
  return (options: NavigateOptions<RegisteredRouter, From, '.', From, MaskPath>) => {
    const mask = names
      ? repositoryLinkMask(
          names,
          router.buildLocation<RegisteredRouter, '.', From, From, MaskPath>({
            ...options,
            leaveParams: false,
          }),
        )
      : undefined
    return navigate<RegisteredRouter, '.', From, From, MaskPath>(
      Object.assign({}, options, { mask }),
    )
  }
}
