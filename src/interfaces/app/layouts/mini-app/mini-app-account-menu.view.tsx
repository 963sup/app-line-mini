import {
  OwnProfileStatusDialog,
  useInterfaceLocaleMenu,
} from '../../features/account/profile/account-profile.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/interfaces/shadcn/components/ui/avatar'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import type { MiniAppAccount } from '../../features/iam/iam-public.entry'
import type { useAccountDirectory } from '../../features/account/directory/account-directory.entry'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../../../shadcn/components/ui/dropdown-menu'
import { SignOutButton } from '../../features/iam/identity/iam-identity.entry'

export interface AccountMenuLinks {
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
  { kind: 'Organization', label: m.organizations },
  { kind: 'Enterprise', label: m.enterprises },
] as const

export function AccountMenu({
  workspace,
  account,
  directory,
  links,
}: {
  workspace?: { kind: string; name: string; id: string }
  account: MiniAppAccount
  directory: ReturnType<typeof useAccountDirectory>
  links: AccountMenuLinks
}) {
  const container = workspace && workspace.kind !== 'User' ? workspace : undefined
  const profile = container
    ? container.kind === 'Enterprise'
      ? links.enterprise(container.id)
      : links.organization(container.id)
    : links.profile
  const name = container?.name ?? account.displayName
  const localeMenu = useInterfaceLocaleMenu(account.id)
  const [editingStatus, setEditingStatus] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const accounts =
    !directory.isPlaceholderData && directory.data?.state === 'ready' ? directory.data.accounts : []
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button ref={trigger} variant="ghost" size="icon" aria-label={m.account_menu()} />
          }
        >
          <Avatar>
            {!container && account.pictureUrl && <AvatarImage src={account.pictureUrl} alt="" />}
            <AvatarFallback>{Array.from(name)[0]}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-w-[calc(100vw-2rem)]">
          <DropdownMenuItem disabled>{name}</DropdownMenuItem>
          {!container && (
            <DropdownMenuItem onClick={() => setEditingStatus(true)}>
              {m.set_status()}
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem render={profile}>
            {container?.kind === 'Enterprise'
              ? m.enterprise_profile()
              : container
                ? m.organization_profile()
                : m.profile()}
          </DropdownMenuItem>
          {container?.kind !== 'Enterprise' && (
            <DropdownMenuItem render={links.repositories}>{m.repositories()}</DropdownMenuItem>
          )}
          <DropdownMenuItem render={links.stars}>{m.stars()}</DropdownMenuItem>
          <DropdownMenuItem render={links.gists}>{m.gists()}</DropdownMenuItem>
          {accountSubmenus.map(({ kind, label }) => {
            const entries = accounts.filter((entry) => entry.kind === kind)
            return (
              <DropdownMenuSub key={kind}>
                <DropdownMenuSubTrigger>{label()}</DropdownMenuSubTrigger>
                <DropdownMenuSubContent className="max-h-(--available-height) max-w-[min(18rem,calc(100vw-2rem))] overflow-y-auto">
                  {directory.isError ? (
                    <DropdownMenuItem disabled>
                      {m.unable_load_accounts({ kind: label() })}
                    </DropdownMenuItem>
                  ) : directory.isPending || directory.isPlaceholderData ? (
                    <DropdownMenuItem disabled>
                      {m.loading_accounts_kind({ kind: label() })}
                    </DropdownMenuItem>
                  ) : entries.length === 0 ? (
                    <DropdownMenuItem disabled>{m.no_accounts({ kind: label() })}</DropdownMenuItem>
                  ) : (
                    entries.map((entry) => (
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
          <DropdownMenuItem render={links.sponsors}>{m.sponsors()}</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={links.settings}>{m.settings()}</DropdownMenuItem>
          {localeMenu}
          <SignOutButton menu />
        </DropdownMenuContent>
      </DropdownMenu>
      {editingStatus && (
        <Suspense fallback={<span role="status">{m.loading()}</span>}>
          <OwnProfileStatusDialog
            subject={account.id}
            organizations={accounts.filter((entry) => entry.kind === 'Organization')}
            finalFocus={trigger}
            onDismiss={() => {
              setEditingStatus(false)
            }}
          />
        </Suspense>
      )}
    </>
  )
}
