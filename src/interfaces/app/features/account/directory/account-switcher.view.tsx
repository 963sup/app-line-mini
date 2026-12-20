import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '@/interfaces/app/feedback/feedback-failure-text.model'
import { teamOptionLabels } from '../team/account-team-option-labels.model'
import { Suspense, lazy, useEffect, useState } from 'react'
import type { useAccountDirectory } from './account-directory.model'
import { Building2, Check, ChevronsUpDown } from 'lucide-react'
import { useIsMobile } from '../../../../shadcn/hooks/use-mobile'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '../../../../shadcn/components/ui/popover'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '../../../../shadcn/components/ui/sheet'

import type { TeamSummary } from '../../../../../contexts/governance/contracts/organization-client.api'

const CreateOwnerAccount = lazy(async () => ({
  default: (await import('../ownership/account-create-owner-account.view')).CreateOwnerAccount,
}))

const labels = {
  User: m.personal_account,
  Enterprise: m.enterprise_account,
  Organization: m.organization_account,
}

interface SwitcherProps {
  subject: string
  team?: string
  onSelect: (id: string, team?: string, replace?: boolean) => void
}

export default function AccountSwitcher({
  subject,
  team,
  onSelect,
  directory,
}: SwitcherProps & { directory: ReturnType<typeof useAccountDirectory> }) {
  const { data, isError, isPlaceholderData, refetch } = directory
  const mobile = useIsMobile()
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (isError || isPlaceholderData) return
    if (data?.state === 'revoked') onSelect(subject, undefined, true)
    else if (team && data?.state === 'ready' && !data.teams.some((entry) => entry.id === team))
      onSelect(data.selected.id, undefined, true)
  }, [data, isError, isPlaceholderData, onSelect, subject, team])
  if (isError)
    return (
      <Button variant="outline" onClick={() => void refetch()}>
        {failureText(directory.error)} {m.retry()}
      </Button>
    )
  if (data?.state === 'login')
    return (
      <Button variant="outline" onClick={() => window.location.reload()}>
        {m.verify_line()}
      </Button>
    )
  if (data?.state !== 'ready') return <p role="status">{m.loading_accounts()}</p>
  const { accounts, selected, teams } = data
  const selectedTeam = teams.find((entry) => entry.id === team)
  const optionLabels = teamOptionLabels(teams)
  const title = selectedTeam
    ? selected.name + ' › ' + optionLabels.get(selectedTeam.id)
    : selected.name
  const teamLabel = (entry: TeamSummary) =>
    entry.ownerAccountId.startsWith('enterprise:') ? m.enterprise_team() : m.organization_team()
  const trigger = (
    <Button
      type="button"
      variant="ghost"
      aria-label={m.switch_account_named({ name: title })}
      className="h-auto min-h-11 w-full gap-2 p-2 text-left"
    >
      <Building2 className="size-8 rounded-lg bg-sidebar-primary p-1.5 text-sidebar-primary-foreground" />
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-sm">{title}</strong>
        <span className="block truncate text-xs text-muted-foreground">
          {selectedTeam ? teamLabel(selectedTeam) : labels[selected.kind]()}
        </span>
      </span>
      <ChevronsUpDown className="size-4" />
    </Button>
  )
  const list = (
    <div className="max-h-[55dvh] overflow-y-auto text-sm">
      {accounts.map((account) => (
        <Button
          key={account.id}
          type="button"
          variant="ghost"
          aria-current={(!selectedTeam && account.id === selected.id) || undefined}
          className="h-auto min-h-11 w-full justify-between gap-2 px-3 py-2 text-left whitespace-normal"
          onClick={() => {
            onSelect(account.id)
            setOpen(false)
          }}
        >
          <span className="min-w-0 break-words">{account.name}</span>
          <small>{labels[account.kind]()}</small>
          {!selectedTeam && account.id === selected.id && <Check className="size-4" />}
        </Button>
      ))}
      {!isPlaceholderData && teams.length > 0 && (
        <div
          role="group"
          aria-label={m.account_teams({ name: selected.name })}
          className="border-t pt-1"
        >
          {teams.map((entry) => (
            <Button
              key={entry.id}
              type="button"
              variant="ghost"
              aria-current={entry.id === team || undefined}
              className="h-auto min-h-11 w-full justify-between gap-2 px-3 py-2 text-left whitespace-normal"
              onClick={() => {
                onSelect(selected.id, entry.id)
                setOpen(false)
              }}
            >
              <span className="min-w-0 break-words">{optionLabels.get(entry.id)}</span>
              <small>{teamLabel(entry)}</small>
              {entry.id === team && <Check className="size-4" />}
            </Button>
          ))}
        </div>
      )}
      {open && !isPlaceholderData && (
        <Suspense fallback={<p role="status">{m.loading()}</p>}>
          <CreateOwnerAccount
            key={selected.id}
            selected={selected}
            onCreated={(id) => {
              setOpen(false)
              onSelect(id)
            }}
          />
        </Suspense>
      )}
    </div>
  )
  return mobile ? (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger} />
      <SheetContent side="bottom" className="rounded-t-xl p-4">
        <SheetTitle>{m.switch_account()}</SheetTitle>
        {list}
      </SheetContent>
    </Sheet>
  ) : (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start">
        <PopoverTitle>{m.switch_account()}</PopoverTitle>
        {list}
      </PopoverContent>
    </Popover>
  )
}
