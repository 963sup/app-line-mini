import { lazy, Suspense, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MiniAppLayout } from './mini-app-layout'
import { AccountSwitcher } from '../../features/account/directory'
import { useAccountSelection } from '../../workflows/account-selection'
import type { MiniAppAccount } from '../../features/iam'
import { MiniAppContext } from './mini-app-context'
import { Navigation, type MiniAppNavigationLinks } from './mini-app-navigation'
import { AccountMenu, type AccountMenuLinks } from './account-menu'

import { MiniAppBreadcrumb, MiniAppHeaderActions, type MiniAppHeaderLinks } from './mini-app-header'

declare const __TANSTACK_DEVTOOLS__: boolean

const QueryDevtools = __TANSTACK_DEVTOOLS__
  ? lazy(async () => ({
      default: (await import('@tanstack/react-query-devtools')).ReactQueryDevtools,
    }))
  : undefined

type ShellProps = {
  account: MiniAppAccount
  refreshSession: () => void
  selectedAccountId?: string
  navigation: MiniAppNavigationLinks
  headerLinks: (ownerId?: string) => MiniAppHeaderLinks
  accountMenu: (accountId: string) => AccountMenuLinks
  selectedTeamId?: string
  selectAccount: (id: string, team?: string, replace?: boolean) => void
  children: ReactNode
}

export default function MiniAppShell(props: ShellProps) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } }),
  )
  return (
    <QueryClientProvider client={client}>
      <MiniAppSidebar {...props} />
      {QueryDevtools && (
        <Suspense fallback={null}>
          <QueryDevtools buttonPosition="bottom-left" />
        </Suspense>
      )}
    </QueryClientProvider>
  )
}

function MiniAppSidebar({
  account,
  refreshSession,
  selectedAccountId,
  selectedTeamId,
  selectAccount,
  navigation,
  accountMenu,
  headerLinks,
  children,
}: ShellProps) {
  const subject = account.id
  const directory = useAccountSelection(subject, selectedAccountId)
  const selected =
    !directory.isPlaceholderData && directory.data?.state === 'ready'
      ? directory.data.selected
      : undefined
  const resourceOwners =
    directory.data?.state === 'ready'
      ? directory.data.accounts.filter((account) => account.kind !== 'Enterprise')
      : []
  const links = headerLinks(selected && selected.kind !== 'Enterprise' ? selected.id : undefined)
  return (
    <MiniAppContext.Provider
      value={{ account, refreshSession, resourceOwners, selected, directory }}
    >
      <MiniAppLayout
        breadcrumb={<MiniAppBreadcrumb pathname={links.pathname} home={links.home} />}
        accountSwitcher={
          <AccountSwitcher
            directory={directory}
            subject={account.id}
            team={selectedTeamId}
            onSelect={selectAccount}
          />
        }
        navigation={<Navigation subject={subject} selected={selected} links={navigation} />}
        actions={
          <>
            <MiniAppHeaderActions
              key={JSON.stringify([subject, selectedAccountId, selectedTeamId, links.pathname])}
              {...links}
              subject={subject}
            />
            <AccountMenu account={account} directory={directory} links={accountMenu(account.id)} />
          </>
        }
      >
        {children}
      </MiniAppLayout>
    </MiniAppContext.Provider>
  )
}
