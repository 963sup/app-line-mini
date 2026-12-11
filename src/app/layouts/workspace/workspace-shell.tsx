import { lazy, Suspense, useState, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { WorkspaceLayout } from './workspace-layout'
import { AccountSwitcher } from '../../features/account/directory'
import { useAccountSelection } from '../../workflows/workspace'
import type { MiniAppAccount } from '../../features/iam'
import { RepositoryDirectory } from '../../features/repository/repository'
import { IssueTemplateSource } from '../../features/repository/issue-template'
import { MiniAppContext } from './workspace-context'
import { Navigation, type WorkspaceNavigationLinks } from './workspace-navigation'
import { AccountMenu, type AccountMenuLinks } from './account-menu'

import {
  WorkspaceBreadcrumb,
  WorkspaceHeaderActions,
  type WorkspaceHeaderLinks,
} from './workspace-header'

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
  navigation: WorkspaceNavigationLinks
  headerLinks: (ownerId?: string) => WorkspaceHeaderLinks
  onSearch: () => void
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
        <IssueTemplateSource subject={props.account.id}>
          <MiniAppSidebar {...props} />
        </IssueTemplateSource>
      </RepositoryDirectory>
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
  onSearch,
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
      <WorkspaceLayout
        breadcrumb={<WorkspaceBreadcrumb label={links.label} home={links.home} />}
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
            <WorkspaceHeaderActions {...links} onSearch={onSearch} />
            <AccountMenu account={account} directory={directory} links={accountMenu(account.id)} />
          </>
        }
      >
        {children}
      </WorkspaceLayout>
    </MiniAppContext.Provider>
  )
}
