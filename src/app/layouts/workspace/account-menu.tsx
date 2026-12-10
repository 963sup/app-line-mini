import type { ReactElement } from 'react'
import { SidebarAccount } from '../../features/account/directory'
import type { MiniAppAccount } from '../../features/iam'
import type { useAccountDirectory } from '../../features/account'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
} from '../../../shadcn/components/ui/dropdown-menu'
import { SignOutButton } from '../../features/iam'

export interface AccountMenuLinks {
  status: ReactElement
  profile: ReactElement
  stars: ReactElement
  gists: ReactElement
  sponsors: ReactElement
  settings: ReactElement
  organization: (id: string) => ReactElement
  enterprise: (id: string) => ReactElement
  repositories: ReactElement
}

const accountSubmenus = [
  { kind: 'Organization', label: 'Organizations' },
  { kind: 'Enterprise', label: 'Enterprises' },
] as const

export function AccountMenu({
  account,
  directory,
  links,
}: {
  account: MiniAppAccount
  directory: ReturnType<typeof useAccountDirectory>
  links: AccountMenuLinks
}) {
  return (
    <SidebarAccount
      account={account}
      renderMenu={(content) => (
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Account menu"
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-sidebar-accent"
          >
            {content}
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="max-w-[calc(100vw-2rem)]">
            <DropdownMenuItem render={links.status}>Set status</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={links.profile}>Profile</DropdownMenuItem>
            <DropdownMenuItem render={links.repositories}>Repositories</DropdownMenuItem>
            <DropdownMenuItem render={links.stars}>Stars</DropdownMenuItem>
            <DropdownMenuItem render={links.gists}>Gists</DropdownMenuItem>
            {accountSubmenus.map(({ kind, label }) => {
              const accounts =
                directory.isPlaceholderData || directory.data?.state !== 'ready'
                  ? []
                  : directory.data.accounts.filter((entry) => entry.kind === kind)
              return (
                <DropdownMenuSub key={label}>
                  <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="max-h-(--available-height) max-w-[min(18rem,calc(100vw-2rem))] overflow-y-auto">
                    {directory.isError ? (
                      <DropdownMenuItem disabled>Unable to load {label}</DropdownMenuItem>
                    ) : directory.isPending || directory.isPlaceholderData ? (
                      <DropdownMenuItem disabled>Loading {label}…</DropdownMenuItem>
                    ) : accounts.length === 0 ? (
                      <DropdownMenuItem disabled>No {label}</DropdownMenuItem>
                    ) : (
                      accounts.map((entry) => (
                        <DropdownMenuItem
                          key={entry.id}
                          className="break-words"
                          render={
                            kind === 'Organization'
                              ? links.organization(entry.id)
                              : links.enterprise(entry.id)
                          }
                        >
                          {entry.name}
                        </DropdownMenuItem>
                      ))
                    )}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
              )
            })}
            <DropdownMenuItem render={links.sponsors}>Sponsors</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={links.settings}>Settings</DropdownMenuItem>
            <SignOutButton menu />
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    />
  )
}
