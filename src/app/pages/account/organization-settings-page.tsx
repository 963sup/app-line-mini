import * as m from '@/app/i18n/generated/messages.js'
import type { ReactElement, ReactNode } from 'react'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@/shadcn/components/ui/navigation-menu'
import { AccountGovernance } from '../../features/account'
import { Members } from '../../features/iam'
import { OrganizationRepositoryAccess } from '../../widgets/organization'

import { settingLabels, type OrganizationSetting } from './organization-settings-sections'

const groups = [
  { label: 'Organization roles', entries: ['role-management', 'role-assignments'] },
  {
    label: 'Moderation',
    entries: ['blocked-users', 'interaction-limits', 'code-review-limits', 'moderators'],
  },
] as const

const unavailable = {
  'import-export': '目前尚未開放組織資料匯入或匯出。',
  'blocked-users': '目前尚未開放組織層級的使用者封鎖。',
  'interaction-limits': '目前尚未開放組織層級的互動限制。',
  'code-review-limits': '目前尚未開放組織層級的程式碼審查限制。',
  moderators: '目前尚未開放組織管理員以外的 Moderators 指派。',
} as const

export function OrganizationSettingsPage({
  id,
  subject,
  setting = 'general',
  renderLink,
  general,
}: {
  id: string
  subject: string
  setting?: OrganizationSetting
  renderLink: (setting: OrganizationSetting) => ReactElement
  general: ReactNode
}) {
  function navigationLink(entry: OrganizationSetting, topLevel: boolean) {
    const active = entry === setting
    return (
      <NavigationMenuLink
        active={active}
        aria-current={active ? 'page' : undefined}
        className={topLevel ? navigationMenuTriggerStyle() : 'whitespace-nowrap'}
        render={renderLink(entry)}
      >
        {settingLabels[entry]}
      </NavigationMenuLink>
    )
  }

  function groupMenu({ label, entries }: (typeof groups)[number]) {
    return (
      <NavigationMenuItem>
        <NavigationMenuTrigger
          className={
            entries.some((entry) => entry === setting) ? 'bg-muted text-foreground' : undefined
          }
        >
          {label}
        </NavigationMenuTrigger>
        <NavigationMenuContent>
          <ul className="grid min-w-44 gap-0.5">
            {entries.map((entry) => (
              <li key={entry}>{navigationLink(entry, false)}</li>
            ))}
          </ul>
        </NavigationMenuContent>
      </NavigationMenuItem>
    )
  }

  return (
    <div className="grid min-w-0 gap-4">
      <NavigationMenu
        aria-label="Organization settings"
        className="max-w-full justify-start border-b pb-2"
      >
        <NavigationMenuList className="flex-wrap justify-start gap-1">
          <NavigationMenuItem>{navigationLink('general', true)}</NavigationMenuItem>
          {groupMenu(groups[0])}
          <NavigationMenuItem>{navigationLink('repository-roles', true)}</NavigationMenuItem>
          <NavigationMenuItem>{navigationLink('member-privileges', true)}</NavigationMenuItem>
          <NavigationMenuItem>{navigationLink('import-export', true)}</NavigationMenuItem>
          {groupMenu(groups[1])}
        </NavigationMenuList>
      </NavigationMenu>
      <section
        key={setting}
        aria-labelledby="organization-setting-heading"
        className="grid min-w-0 gap-3"
      >
        <h2 id="organization-setting-heading" className="text-lg font-semibold">
          {settingLabels[setting]}
        </h2>
        {setting === 'general' ? (
          general
        ) : setting === 'role-management' ? (
          <dl className="grid gap-3 ui-panel-spacious text-sm">
            <div>
              <dt className="font-semibold">Owner</dt>
              <dd>{m.organization_owner_description()}</dd>
            </div>
            <div>
              <dt className="font-semibold">Member</dt>
              <dd>{m.organization_repo_permissions_description()}</dd>
            </div>
          </dl>
        ) : setting === 'role-assignments' ? (
          <>
            <section aria-label="Owners" className="grid gap-2 ui-panel-spacious">
              <h3 className="font-medium">Owners</h3>
              <AccountGovernance accountId={id} subject={subject} view="owners" />
            </section>
            <section aria-label="Members" className="grid gap-2 ui-panel-spacious">
              <h3 className="font-medium">Members</h3>
              <Members accountId={id} subject={subject} />
            </section>
          </>
        ) : setting === 'repository-roles' || setting === 'member-privileges' ? (
          <OrganizationRepositoryAccess
            id={id}
            subject={subject}
            section={setting === 'repository-roles' ? 'roles' : 'base'}
          />
        ) : (
          <p className="text-sm text-muted-foreground">{unavailable[setting]}</p>
        )}
      </section>
    </div>
  )
}
