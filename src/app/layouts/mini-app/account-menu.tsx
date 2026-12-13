import { getLocale } from '@/app/i18n/generated/runtime.js'
import { OwnProfileStatusDialog, useInterfaceLocale } from '../../features/account/profile'
import { failureText } from '@/app/feedback/failure-text'
import * as m from '@/app/i18n/generated/messages.js'
import { Suspense, useRef, useState, type ReactElement } from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/shadcn/components/ui/avatar'
import { Button } from '@/shadcn/components/ui/button'
import type { MiniAppAccount } from '../../features/iam'
import type { useAccountDirectory } from '../../features/account/directory'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
  DropdownMenuSeparator,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from '../../../shadcn/components/ui/dropdown-menu'
import { SignOutButton } from '../../features/iam/identity'

export interface AccountMenuLinks {
  profile: ReactElement
  stars: ReactElement
  gists: ReactElement
  /** Links to the authenticated organization reward ledger. */
  points: ReactElement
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
  account,
  directory,
  links,
}: {
  account: MiniAppAccount
  directory: ReturnType<typeof useAccountDirectory>
  links: AccountMenuLinks
}) {
  const locale = useInterfaceLocale(account.id)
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
            {account.pictureUrl && <AvatarImage src={account.pictureUrl} alt="" />}
            <AvatarFallback>{Array.from(account.displayName)[0]}</AvatarFallback>
          </Avatar>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-w-[calc(100vw-2rem)]">
          <DropdownMenuItem disabled>{account.displayName}</DropdownMenuItem>
          <DropdownMenuItem onClick={() => setEditingStatus(true)}>
            {m.set_status()}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={links.profile}>{m.profile()}</DropdownMenuItem>
          <DropdownMenuItem render={links.repositories}>{m.repositories()}</DropdownMenuItem>
          <DropdownMenuItem render={links.stars}>{m.stars()}</DropdownMenuItem>
          <DropdownMenuItem render={links.gists}>{m.gists()}</DropdownMenuItem>
          <DropdownMenuItem render={links.points}>{m.points()}</DropdownMenuItem>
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
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>{m.language()}</DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {locale.isError && <p role="alert">{failureText(locale.error)}</p>}
              <DropdownMenuRadioGroup
                value={getLocale()}
                onValueChange={(value) => {
                  if (!locale.isPending && (value === 'zh-TW' || value === 'en'))
                    locale.mutate(value)
                }}
              >
                <DropdownMenuRadioItem
                  value="zh-TW"
                  data-operation-id="account.profile.setInterfaceLocale"
                  disabled={locale.isPending}
                >
                  {m.language_zh()}
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem
                  value="en"
                  data-operation-id="account.profile.setInterfaceLocale"
                  disabled={locale.isPending}
                >
                  {m.language_en()}
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuSub>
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
