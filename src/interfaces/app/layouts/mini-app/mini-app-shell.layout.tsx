import { Button } from '@/interfaces/shadcn/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/interfaces/shadcn/components/ui/dropdown-menu'
import { Building2, Coins, History } from 'lucide-react'
import { usePersonalPoints } from '../../features/finance/points/finance-personal-points.entry'
import {
  AddressObserver,
  UserNameContext,
} from '../../features/account/address-links/account-address-links.entry'
import { Suspense, lazy, useState } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MiniAppLayout } from './mini-app-main.layout'
import { AccountSwitcher } from '../../features/account/directory/account-directory.entry'
import { useAccountSelection } from '../../workflows/account-selection/account-selection-public.entry'
import type { MiniAppAccount } from '../../features/iam/iam-public.entry'
import { MiniAppContext } from './mini-app-context.model'
import { Navigation } from './mini-app-navigation.view'
import type { MiniAppNavigationLinks } from './mini-app-navigation.view'
import { AccountMenu } from './mini-app-account-menu.view'
import type { AccountMenuLinks } from './mini-app-account-menu.view'

import { MiniAppBreadcrumb, MiniAppHeaderActions } from './mini-app-header.view'
import type { MiniAppHeaderLinks } from './mini-app-header.view'

declare const __TANSTACK_DEVTOOLS__: boolean

const QueryDevtools = __TANSTACK_DEVTOOLS__
  ? lazy(async () => ({
      default: (await import('@tanstack/react-query-devtools')).ReactQueryDevtools,
    }))
  : undefined

type ShellProps = {
  account: MiniAppAccount
  refreshSession: () => void
  resourceOwnerRoute?: boolean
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
  resourceOwnerRoute,
  selectedTeamId,
  selectAccount,
  navigation,
  accountMenu,
  headerLinks,
  children,
}: ShellProps) {
  const subject = account.id
  const directory = useAccountSelection(subject, selectedAccountId, resourceOwnerRoute)
  const pendingSwitcher = <p role="status">{m.loading_accounts()}</p>
  const selected =
    !directory.isPlaceholderData && directory.data?.state === 'ready'
      ? directory.data.selected
      : undefined
  const resourceOwners =
    directory.data?.state === 'ready'
      ? directory.data.accounts.filter((candidateAccount) => candidateAccount.kind !== 'Enterprise')
      : []
  const links = headerLinks(selected && selected.kind !== 'Enterprise' ? selected.id : undefined)
  const quick = links.pathname.startsWith('/quick/')
  const points = usePersonalPoints(
    subject,
    quick ? undefined : selected,
    !quick && directory.data?.state === 'ready' ? directory.data.accounts : [],
    links.wallet,
    links.pathname,
  )
  const label = [m.my_points(), points.text].filter(Boolean).join(' · ')
  return (
    <UserNameContext.Provider
      value={(id) =>
        id === subject ? (
          account.displayName
        ) : (
          <AddressObserver subject={subject} target={{ kind: 'User', id }}>
            {(address) => address?.displayName || m.unknown()}
          </AddressObserver>
        )
      }
    >
      <MiniAppContext.Provider
        value={{
          Address: AddressObserver,
          account,
          refreshSession,
          resourceOwners,
          selected,
          directory,
        }}
      >
        {quick ? (
          <div className="mx-auto grid w-full max-w-lg gap-4 p-4">{children}</div>
        ) : (
          <MiniAppLayout
            breadcrumb={<MiniAppBreadcrumb pathname={links.pathname} home={links.home} />}
            accountSwitcher={
              directory.isPending && !directory.isError ? (
                pendingSwitcher
              ) : (
                <Suspense fallback={pendingSwitcher}>
                  <AccountSwitcher
                    directory={directory}
                    subject={account.id}
                    team={selectedTeamId}
                    onSelect={selectAccount}
                  />
                </Suspense>
              )
            }
            navigation={<Navigation subject={subject} selected={selected} links={navigation} />}
            actions={
              <>
                <MiniAppHeaderActions
                  key={JSON.stringify([subject, selectedAccountId, selectedTeamId, links.pathname])}
                  {...links}
                  subject={subject}
                />
                <DropdownMenu key={JSON.stringify([subject, selected?.id, points.enterprise])}>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5 px-2 tabular-nums"
                        aria-label={label}
                      />
                    }
                  >
                    <Coins aria-hidden="true" />
                    {points.amount && (
                      <span
                        className={
                          points.amount.length > 10 ? 'hidden sm:inline' : 'whitespace-nowrap'
                        }
                      >
                        {points.amount}
                      </span>
                    )}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-60 max-w-[calc(100vw-2rem)]">
                    <div className="grid gap-1 px-2 py-2">
                      <span className="text-xs text-muted-foreground wrap-anywhere">
                        {points.name ?? m.my_points()}
                      </span>
                      {points.amount && (
                        <strong className="text-lg tabular-nums wrap-anywhere">
                          {points.amount}
                        </strong>
                      )}
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem render={links.personalPoints(subject, points.enterprise)}>
                      <History />
                      {points.amount ? m.transactions() : m.open_points_page()}
                    </DropdownMenuItem>
                    {selected && selected.kind !== 'User' && (
                      <DropdownMenuItem render={links.workspacePoints}>
                        <Building2 />
                        {m.workspace_points()}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
                <AccountMenu
                  account={account}
                  directory={directory}
                  workspace={selected}
                  links={accountMenu(selected?.id ?? subject)}
                />
              </>
            }
          >
            {children}
          </MiniAppLayout>
        )}
      </MiniAppContext.Provider>
    </UserNameContext.Provider>
  )
}
