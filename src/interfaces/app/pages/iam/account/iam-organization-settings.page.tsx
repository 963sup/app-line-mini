import { OrganizationTime } from '../../../features/workforce/human/workforce-human.entry'
import { renderRosterIdentity } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { PersonPicker } from '../../../features/account/resources/account-resources.entry'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactElement, ReactNode } from 'react'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@/interfaces/shadcn/components/ui/navigation-menu'
import { AccountGovernance } from '../../../features/account/account-public.entry'
import { Members } from '../../../features/iam/iam-public.entry'
import { OrganizationRepositoryAccess } from '../../../widgets/organization/organization-public.entry'

import type { OrganizationSetting } from './iam-organization-settings-sections.model'

const settingLabels = {
  general: m.general_nav,
  integrations: m.integrations_nav,
  'role-management': m.role_management_nav,
  'role-assignments': m.role_assignments_nav,
  'repository-roles': m.repository_roles_nav,
  'member-privileges': m.member_privileges_nav,
} satisfies Record<OrganizationSetting, () => string>

const roleEntries = ['role-management', 'role-assignments'] as const

export function OrganizationSettingsPage({
  id,
  subject,
  setting = 'general',
  renderLink,
  general,
  integrations,
}: {
  id: string
  subject: string
  setting?: OrganizationSetting
  renderLink: (setting: OrganizationSetting) => ReactElement
  general: ReactNode
  integrations: ReactNode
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
        {settingLabels[entry]()}
      </NavigationMenuLink>
    )
  }

  function roleMenu() {
    return (
      <NavigationMenuItem>
        <NavigationMenuTrigger
          className={
            roleEntries.some((entry) => entry === setting) ? 'bg-muted text-foreground' : undefined
          }
        >
          {m.organization_roles_nav()}
        </NavigationMenuTrigger>
        <NavigationMenuContent>
          <ul className="grid min-w-44 gap-0.5">
            {roleEntries.map((entry) => (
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
        aria-label={m.organization_settings_nav()}
        className="max-w-full justify-start border-b pb-2"
      >
        <NavigationMenuList className="flex-wrap justify-start gap-1">
          <NavigationMenuItem>{navigationLink('general', true)}</NavigationMenuItem>
          <NavigationMenuItem>{navigationLink('integrations', true)}</NavigationMenuItem>
          {roleMenu()}
          <NavigationMenuItem>{navigationLink('repository-roles', true)}</NavigationMenuItem>
          <NavigationMenuItem>{navigationLink('member-privileges', true)}</NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
      <section
        key={setting}
        aria-labelledby="organization-setting-heading"
        className="grid min-w-0 gap-3"
      >
        <h2 id="organization-setting-heading" className="text-lg font-semibold">
          {settingLabels[setting]()}
        </h2>
        {setting === 'general' ? (
          <>
            {general}
            <OrganizationTime
              key={JSON.stringify([id, subject])}
              organizationId={id}
              subject={subject}
            />
          </>
        ) : setting === 'integrations' ? (
          integrations
        ) : setting === 'role-management' ? (
          <dl className="grid gap-3 ui-panel-spacious text-sm">
            <div>
              <dt className="font-semibold">{m.owner_nav()}</dt>
              <dd>{m.organization_owner_description()}</dd>
            </div>
            <div>
              <dt className="font-semibold">{m.member_nav()}</dt>
              <dd>{m.organization_repo_permissions_description()}</dd>
            </div>
          </dl>
        ) : setting === 'role-assignments' ? (
          <>
            <section aria-label={m.owners_nav()} className="grid gap-2 ui-panel-spacious">
              <h3 className="font-medium">{m.owners_nav()}</h3>
              <AccountGovernance
                accountId={id}
                subject={subject}
                renderIdentity={renderRosterIdentity}
                view="organization-owners"
              />
            </section>
            <section aria-label={m.members()} className="grid gap-2 ui-panel-spacious">
              <h3 className="font-medium">{m.members()}</h3>
              <Members
                renderIdentity={renderRosterIdentity}
                PersonPicker={PersonPicker}
                accountId={id}
                subject={subject}
              />
            </section>
          </>
        ) : (
          <OrganizationRepositoryAccess
            id={id}
            subject={subject}
            section={setting === 'repository-roles' ? 'roles' : 'base'}
          />
        )}
      </section>
    </div>
  )
}
