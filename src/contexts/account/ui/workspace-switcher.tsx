import { failureText } from '../../../integrations/http/failure-text'
import { CreateWorkspace } from './create-workspace'
import { teamOptionLabels } from './team-option-labels'
import { useEffect, useState } from 'react'
import type { useAccountDirectory } from './account-directory'
import { Building2, Check, ChevronsUpDown } from 'lucide-react'
import { useIsMobile } from '../../../shadcn/hooks/use-mobile'
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from '../../../shadcn/components/ui/popover'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '../../../shadcn/components/ui/sheet'

import type { TeamSummary } from '../contracts/index'

const labels = { User: '個人帳戶', Enterprise: '企業帳戶', Organization: '組織帳戶' }

interface SwitcherProps {
  subject: string
  workspace?: string
  team?: string
  onSelect: (id: string, team?: string, replace?: boolean) => void
}

export default function WorkspaceSwitcher({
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
  if (isError) return <button onClick={() => void refetch()}>{failureText(directory.error)} 重試</button>
  if (data?.state === 'login')
    return <button onClick={() => window.location.reload()}>重新驗證 LINE 身分</button>
  if (data?.state !== 'ready') return <p>載入帳戶中…</p>
  const { accounts, selected, teams } = data
  const selectedTeam = teams.find((entry) => entry.id === team)
  const optionLabels = teamOptionLabels(teams)
  const title = selectedTeam
    ? selected.name + ' › ' + optionLabels.get(selectedTeam.id)
    : selected.name
  const teamLabel = (entry: TeamSummary) =>
    entry.ownerAccountId.startsWith('enterprise:') ? '企業團隊' : '組織團隊'
  const trigger = (
    <button
      type="button"
      aria-label={'切換帳戶，' + title}
      className="flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-sidebar-accent"
    >
      <Building2 className="size-8 rounded-lg bg-sidebar-primary p-1.5 text-sidebar-primary-foreground" />
      <span className="min-w-0 flex-1">
        <strong className="block truncate text-sm">{title}</strong>
        <span className="block truncate text-xs text-muted-foreground">
          {selectedTeam ? teamLabel(selectedTeam) : labels[selected.kind]}
        </span>
      </span>
      <ChevronsUpDown className="size-4" />
    </button>
  )
  const list = (
    <div className="max-h-[55dvh] overflow-y-auto text-sm">
      {accounts.map((account) => (
        <button
          key={account.id}
          type="button"
          aria-current={(!selectedTeam && account.id === selected.id) || undefined}
          className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-accent"
          onClick={() => {
            onSelect(account.id)
            setOpen(false)
          }}
        >
          <span>{account.name}</span>
          <small>{labels[account.kind]}</small>
          {!selectedTeam && account.id === selected.id && <Check className="size-4" />}
        </button>
      ))}
      {!isPlaceholderData && teams.length > 0 && (
        <div role="group" aria-label={selected.name + '的團隊'} className="border-t pt-1">
          {teams.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-current={entry.id === team || undefined}
              className="flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left hover:bg-accent"
              onClick={() => {
                onSelect(selected.id, entry.id)
                setOpen(false)
              }}
            >
              <span className="min-w-0 break-words">{optionLabels.get(entry.id)}</span>
              <small>{teamLabel(entry)}</small>
              {entry.id === team && <Check className="size-4" />}
            </button>
          ))}
        </div>
      )}
      {!isPlaceholderData && (
        <CreateWorkspace
          key={selected.id}
          selected={selected}
          onCreated={(id) => {
            setOpen(false)
            onSelect(id)
          }}
        />
      )}
    </div>
  )
  return mobile ? (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger} />
      <SheetContent side="bottom" className="rounded-t-xl p-4">
        <SheetTitle>切換帳戶</SheetTitle>
        {list}
      </SheetContent>
    </Sheet>
  ) : (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={trigger} />
      <PopoverContent align="start">
        <PopoverTitle>切換帳戶</PopoverTitle>
        {list}
      </PopoverContent>
    </Popover>
  )
}
