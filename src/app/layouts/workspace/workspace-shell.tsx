import { useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WorkspaceLayout } from './workspace-layout'
import { AccountSwitcher } from '../../features/account/directory'
import { useAccountSelection } from '../../workflows/workspace'
import type { MiniAppAccount } from '../../features/iam'
import { RepositoryDirectory } from '../../features/repository/repository'
import { MiniAppContext } from './workspace-context'
import { Navigation, type WorkspaceNavigationLinks } from './workspace-navigation'
import { AccountMenu, type AccountMenuLinks } from './account-menu'

type ShellProps = {
  account: MiniAppAccount
  refreshSession: () => void
  selectedAccountId?: string
  navigation: WorkspaceNavigationLinks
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
      <RepositoryDirectory subject={props.account.id}>
        <MiniAppSidebar {...props} />
      </RepositoryDirectory>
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
  return (
    <MiniAppContext.Provider
      value={{ account, refreshSession, resourceOwners, selected, directory }}
    >
      <WorkspaceLayout
        header={
          <AccountSwitcher
            directory={directory}
            subject={account.id}
            team={selectedTeamId}
            onSelect={selectAccount}
          />
        }
        navigation={<Navigation subject={subject} selected={selected} links={navigation} />}
        footer={
          <AccountMenu account={account} directory={directory} links={accountMenu(account.id)} />
        }
      >
        {children}
      </WorkspaceLayout>
    </MiniAppContext.Provider>
  )
}
