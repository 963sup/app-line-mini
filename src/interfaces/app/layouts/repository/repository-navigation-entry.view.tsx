import { useMiniAppContext } from '../mini-app/mini-app-context.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { createContext, useContext } from 'react'
import type { ReactNode } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import type {
  LinkComponentProps,
  NavigateOptions,
  RegisteredRouter,
  UseNavigateResult,
} from '@tanstack/react-router'
import { repositoryLinkMask } from './repository-path.model'

export { settingsPanels, settingsSearch } from './repository-settings-panels.model'

export {
  repositoryDetail,
  repositoryTabs,
  repositoryLocation,
  isRepositoryTab,
} from './repository-path.model'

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
export function RepositoryTargetLink<const TTo extends string>(
  props: LinkComponentProps<'a', RegisteredRouter, string, TTo, string, MaskPath> & {
    params: Target
  },
) {
  const { ownerId, repositoryId } = props.params
  return (
    <RepositoryAddress ownerId={ownerId} repositoryId={repositoryId}>
      <RepositoryNavLink<TTo> {...props} />
    </RepositoryAddress>
  )
}

/** Shared link from checkout history to its source Repository activity session. */
export function renderCheckoutSource(ownerId: string, repositoryId: string, session: string) {
  return (
    <RepositoryTargetLink
      className="underline"
      to="/repositories/$ownerId/$repositoryId/actions/activity"
      params={{ ownerId, repositoryId }}
      search={{ session }}
    >
      {m.checkout_source()}
    </RepositoryTargetLink>
  )
}

/** Keep native typed links, active tab matching and the existing ID destination. */
export function RepositoryNavLink<const TTo extends string>(
  props: LinkComponentProps<'a', RegisteredRouter, string, TTo, string, MaskPath>,
) {
  const names = useContext(RepositoryNavigation)
  const router = useRouter()
  const mask = names
    ? repositoryLinkMask(
        names,
        router.buildLocation<RegisteredRouter, TTo, string, string, MaskPath>({
          ...props,
          leaveParams: false,
        }),
      )
    : undefined
  return (
    <Link<RegisteredRouter, string, TTo, string, MaskPath>
      {...Object.assign({}, props, { mask })}
    />
  )
}

/** Keep branch and filter changes on the same public path, including browser history. */
export function useRepositoryNavigate<TFrom extends string>(navigate: UseNavigateResult<TFrom>) {
  const names = useContext(RepositoryNavigation)
  const router = useRouter()
  return (options: NavigateOptions<RegisteredRouter, TFrom, '.', TFrom, MaskPath>) => {
    const mask = names
      ? repositoryLinkMask(
          names,
          router.buildLocation<RegisteredRouter, '.', TFrom, TFrom, MaskPath>({
            ...options,
            leaveParams: false,
          }),
        )
      : undefined
    return navigate<RegisteredRouter, '.', TFrom, TFrom, MaskPath>(
      Object.assign({}, options, { mask }),
    )
  }
}
