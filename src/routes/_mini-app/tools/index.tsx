import * as m from '@/app/i18n/generated/messages.js'
import { useId, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { isOrganizationId, isOwnerAccountId } from '../../../contexts/account/contracts/client'
import { PlaygroundCapabilities } from './-capabilities'
import { DemoRoute, PlaygroundJourneyRoute } from './-demo-links'
import { FileTool, ToolsPage } from '../../../app/pages/tools/tools-page'
import { AccountResourceOperations } from '../../../app/features/account'
import { WritableRepositoryPicker, useWritableRepositories } from '../../../app/features/repository'
import { calendarEntryResources } from '../../../contexts/schedule/contracts/client'
import { useMiniAppContext } from '../../../app/layouts/workspace/workspace-context'
import { Button, buttonVariants } from '../../../shadcn/components/ui/button'

const playgroundSections = {
  tools: m.business_tools,
  capabilities: m.full_capabilities,
  demo: m.demo_resources,
  scenarios: m.business_scenario,
  activity: m.operations_events,
} as const

type PlaygroundSection = keyof typeof playgroundSections

export const Route = createFileRoute('/_mini-app/tools/')({
  validateSearch: (
    raw,
  ): {
    playground?: PlaygroundSection
    organization?: string
    enterprise?: string
    repository?: string
    appointment?: string
    project?: string
  } => {
    if (
      !__FIREBASE_LOCAL__ ||
      typeof raw.playground !== 'string' ||
      !Object.hasOwn(playgroundSections, raw.playground)
    )
      return {}
    return {
      playground: raw.playground as PlaygroundSection,
      organization: isOrganizationId(raw.organization) ? raw.organization : undefined,
      enterprise:
        isOwnerAccountId(raw.enterprise) && raw.enterprise.startsWith('enterprise:')
          ? raw.enterprise
          : undefined,
      repository:
        typeof raw.repository === 'string' && /^[0-9a-f-]{36}$/i.test(raw.repository)
          ? raw.repository
          : undefined,
      appointment:
        typeof raw.appointment === 'string' && /^[a-z0-9-]{1,128}$/.test(raw.appointment)
          ? raw.appointment
          : undefined,
      project:
        (typeof raw.project === 'number' || typeof raw.project === 'string') &&
        /^[1-9][0-9]*$/.test(String(raw.project)) &&
        Number.isSafeInteger(Number(raw.project))
          ? String(raw.project)
          : undefined,
    }
  },
  component: ToolsIndexRoute,
})

function ToolsIndexRoute() {
  const {
    workspace,
    team,
    playground,
    organization,
    enterprise,
    repository,
    project,
    appointment,
  } = Route.useSearch()
  const search = { workspace, team }
  const session = useMiniAppContext()
  const className = buttonVariants({ variant: 'outline', size: 'lg' })

  const organizationId = isOrganizationId(workspace) ? workspace : undefined
  const navigation = __FIREBASE_LOCAL__ && (
    <nav aria-label="Playground" className="flex flex-wrap gap-2">
      {Object.entries(playgroundSections).map(([key, label]) => {
        const section = key as PlaygroundSection
        const selected = section === (playground ?? 'tools')
        return (
          <Link
            key={section}
            to="/tools"
            search={{
              ...search,
              organization,
              enterprise,
              repository,
              project,
              appointment,
              playground: section,
            }}
            aria-current={selected ? 'page' : undefined}
            className={buttonVariants({ variant: selected ? 'default' : 'outline' })}
          >
            {label()}
          </Link>
        )
      })}
    </nav>
  )
  if (__FIREBASE_LOCAL__ && playground && playground !== 'tools') {
    const locators = {
      organizationId: organization ?? organizationId,
      enterpriseId: enterprise,
      repositoryId: repository,
      projectNumber: project,
      appointmentId: appointment,
    }
    return (
      <div className="grid gap-4">
        {navigation}
        {playground === 'capabilities' ? (
          <PlaygroundCapabilities {...locators} />
        ) : playground === 'demo' ? (
          <DemoRoute {...locators} />
        ) : (
          <PlaygroundJourneyRoute {...locators} section={playground} />
        )}
      </div>
    )
  }

  const directory = session?.directory
  const accounts =
    !directory?.isPlaceholderData && !directory?.isError && directory?.data?.state === 'ready'
      ? directory.data.accounts
      : undefined
  const org = session?.selected?.kind === 'Organization' ? session.selected.id : organizationId
  const ent = session?.selected?.kind === 'Enterprise' ? session.selected.id : undefined
  const selectOrg = (
    <p className="text-sm text-muted-foreground">{m.choose_organization_account()}</p>
  )
  const selectEnterprise = (
    <p className="text-sm text-muted-foreground">{m.choose_enterprise_account()}</p>
  )
  const localAccounts = __FIREBASE_LOCAL__ && session && accounts
  const defaultOwner = session?.selected?.id ?? session?.account.id

  return (
    <ToolsPage
      demoLink={navigation}
      local={
        localAccounts && session && accounts
          ? {
              account: session.account,
              accounts,
              owners: session.resourceOwners,
              defaultOwner: defaultOwner ?? session.account.id,
              refreshSession: session.refreshSession,
            }
          : undefined
      }
      groups={[
        {
          context: 'Account',
          resources: [
            {
              name: '組織',
              content:
                localAccounts && session && accounts ? (
                  <AccountResourceOperations
                    key={session.account.id + ':organization'}
                    kind="Organization"
                    subject={session.account.id}
                    accounts={accounts}
                    allowDelete={__FIREBASE_LOCAL__}
                    renderReadLink={(account) => (
                      <Link
                        className={className}
                        to="/organizations/$organizationId"
                        params={{ organizationId: account.id }}
                        search={{ workspace: account.id, team: undefined }}
                      >
                        {m.view()}
                      </Link>
                    )}
                  />
                ) : org ? (
                  <Link
                    className={className}
                    to="/organizations/$organizationId"
                    params={{ organizationId: org }}
                    search={search}
                  >
                    {m.view_organization()}
                  </Link>
                ) : (
                  selectOrg
                ),
            },
            {
              name: '企業',
              content:
                localAccounts && session && accounts ? (
                  <AccountResourceOperations
                    key={session.account.id + ':enterprise'}
                    kind="Enterprise"
                    subject={session.account.id}
                    accounts={accounts}
                    allowDelete={__FIREBASE_LOCAL__}
                    renderReadLink={(account) => (
                      <Link
                        className={className}
                        to="/enterprises/$enterpriseId"
                        params={{ enterpriseId: account.id }}
                        search={{ workspace: account.id, team: undefined }}
                      >
                        {m.view()}
                      </Link>
                    )}
                  />
                ) : ent ? (
                  <Link
                    className={className}
                    to="/enterprises/$enterpriseId"
                    params={{ enterpriseId: ent }}
                    search={search}
                  >
                    {m.view_enterprise()}
                  </Link>
                ) : (
                  selectEnterprise
                ),
            },
            {
              name: '組織團隊',
              content: org ? (
                <Link
                  className={className}
                  to="/organizations/$organizationId"
                  params={{ organizationId: org }}
                  search={{ ...search, section: 'teams' }}
                >
                  {m.open_team_page()}
                </Link>
              ) : (
                selectOrg
              ),
            },
            {
              name: '企業團隊',
              content: ent ? (
                <Link
                  className={className}
                  to="/enterprises/$enterpriseId"
                  params={{ enterpriseId: ent }}
                  search={{ ...search, section: 'teams' }}
                >
                  {m.open_team_page()}
                </Link>
              ) : (
                selectEnterprise
              ),
            },
            {
              name: '個人資料',
              content: (
                <Link to="/profile" search={search} className={className}>
                  {m.view_personal_profile()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'IAM',
          resources: [
            {
              name: '組織成員',
              content: org ? (
                <Link
                  to="/organizations/$organizationId"
                  params={{ organizationId: org }}
                  search={{ ...search, section: 'people' }}
                  className={className}
                >
                  {m.view_roster()}
                </Link>
              ) : (
                selectOrg
              ),
            },
            {
              name: '組織邀請',
              content: org ? (
                <Link
                  to="/organizations/$organizationId"
                  params={{ organizationId: org }}
                  search={{ ...search, section: 'people', people: 'invitations' }}
                  className={className}
                >
                  {m.open_invitation_page()}
                </Link>
              ) : (
                selectOrg
              ),
            },
          ],
        },
        {
          context: 'Repository',
          resources: [
            {
              name: '儲存庫',
              content: (
                <Link
                  to="/browse/$section"
                  params={{ section: 'repositories' }}
                  search={search}
                  className={className}
                >
                  {m.browse()}
                </Link>
              ),
            },
            {
              name: 'Issue 模板',
              content: (
                <Link to="/tools/templates" search={search} className={className}>
                  {m.issue_template()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Project',
          resources: [
            {
              name: '專案',
              content: (
                <Link
                  to="/browse/$section"
                  params={{ section: 'projects' }}
                  search={search}
                  className={className}
                >
                  {m.browse()}
                </Link>
              ),
            },
            {
              name: '待辦',
              content: (
                <Link to="/tools/tasks" search={search} className={className}>
                  {m.open_tasks_page()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Contract',
          resources: [
            {
              name: '合約',
              content: (
                <Link to="/tools/recognition" search={search} className={className}>
                  {m.recognize()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Notification',
          resources: [
            {
              name: '通知',
              content: (
                <Link to="/notifications" search={search} className={className}>
                  {m.view_inbox()}
                </Link>
              ),
            },
            {
              name: '訂閱',
              content: (
                <Link to="/notifications" search={{ panel: 'subscriptions' }} className={className}>
                  {m.open_subscriptions_page()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Interaction',
          resources: [
            {
              name: '個人 LINE 群組綁定',
              content: (
                <Link
                  to="/profile"
                  search={{ ...search, tab: 'settings' }}
                  hash="line-group-settings"
                  className={className}
                >
                  {m.open_binding_settings()}
                </Link>
              ),
            },
            {
              name: '組織 LINE 群組綁定',
              content: org ? (
                <Link
                  to="/organizations/$organizationId"
                  params={{ organizationId: org }}
                  search={{ ...search, section: 'settings' }}
                  hash="line-group-settings"
                  className={className}
                >
                  {m.open_binding_settings()}
                </Link>
              ) : (
                selectOrg
              ),
            },
            {
              name: '企業 LINE 群組綁定',
              content: ent ? (
                <Link
                  to="/enterprises/$enterpriseId"
                  params={{ enterpriseId: ent }}
                  search={{ ...search, section: 'settings' }}
                  hash="line-group-settings"
                  className={className}
                >
                  {m.open_binding_settings()}
                </Link>
              ) : (
                selectEnterprise
              ),
            },
            {
              name: '儲存庫 LINE 群組綁定',
              content:
                session && session.selected?.kind !== 'Enterprise' ? (
                  <RepositoryGroupSettingsLink
                    key={JSON.stringify([session.account.id, session.selected?.id])}
                    subject={session.account.id}
                    ownerId={session.selected?.id ?? session.account.id}
                    search={search}
                  />
                ) : (
                  <p>{m.choose_personal_org_account()}</p>
                ),
            },
            {
              name: 'LINE 圖文選單',
              content: (
                <Link to="/rich-menu" search={search} className={className}>
                  {m.rich_menu_editor()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Explore',
          resources: [
            {
              name: '資源探索',
              content: (
                <Link to="/explore" search={search} className={className}>
                  {m.browse()}
                </Link>
              ),
            },
            {
              name: '全域搜尋',
              content: (
                <Link to="/search" className={className}>
                  {m.search_button()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Conversation',
          resources: [
            {
              name: '聊天紀錄',
              content: (
                <Link to="/tools/chat-import" search={search} className={className}>
                  {m.import()}
                </Link>
              ),
            },
          ],
        },
        {
          context: 'Automation',
          resources: [
            {
              name: '後續工作',
              content: localAccounts ? null : (
                <p className="text-sm text-muted-foreground">
                  {m.local_playground_direct_operation()}
                </p>
              ),
            },
          ],
        },
        {
          context: 'Content',
          resources: [
            {
              name: '檔案',
              content:
                session && accounts ? (
                  <FileTool
                    key={JSON.stringify([session.account.id, defaultOwner])}
                    subject={session.account.id}
                    owners={session.resourceOwners}
                    defaultOwner={defaultOwner ?? session.account.id}
                  />
                ) : directory?.isPending || directory?.isPlaceholderData ? (
                  <p role="status">{m.loading_business_accounts()}</p>
                ) : (
                  <p role="status">{m.no_available_business_accounts()}</p>
                ),
            },
            {
              name: '公告',
              content: (
                <>
                  <Link to="/tools/announcements" search={search} className={className}>
                    {m.open_announcement_page()}
                  </Link>
                </>
              ),
            },
          ],
        },
        {
          context: 'Analytics',
          resources: [
            {
              name: '組織洞察',
              content: org ? (
                <Link
                  to="/organizations/$organizationId"
                  params={{ organizationId: org }}
                  search={{ ...search, section: 'insights' }}
                  className={className}
                >
                  {m.view_statistics()}
                </Link>
              ) : (
                selectOrg
              ),
            },
          ],
        },
        {
          context: 'Schedule',
          resources: [
            {
              id: calendarEntryResources.event,
              name: '行程',
              content: (
                <>
                  <Link to="/tools/calendar" search={search} className={className}>
                    {m.open_calendar()}
                  </Link>
                </>
              ),
            },
            {
              id: calendarEntryResources.reminder,
              name: '提醒',
              content: (
                <>
                  <Link to="/reminders" className={className}>
                    {m.open_reminders_page()}
                  </Link>
                </>
              ),
            },
          ],
        },
        {
          context: 'Finance',
          resources: [
            {
              name: '財務管理',
              content: (
                <>
                  <Link to="/tools/finance-ledger" search={search} className={className}>
                    {m.ledger()}
                  </Link>
                  <Link to="/tools/finance-applications" search={search} className={className}>
                    {m.applications()}
                  </Link>
                  <Link to="/tools/finance-approvals" search={search} className={className}>
                    {m.approvals()}
                  </Link>
                  <Link to="/tools/finance-reconciliation" search={search} className={className}>
                    {m.reconciliation()}
                  </Link>
                  <Link to="/tools/finance-budget" search={search} className={className}>
                    {m.budget()}
                  </Link>
                </>
              ),
            },
          ],
        },
        {
          context: 'Knowledge',
          resources: [
            {
              name: '知識條目',
              content: localAccounts ? null : (
                <p className="text-sm text-muted-foreground">
                  {m.local_playground_direct_operation()}
                </p>
              ),
            },
          ],
        },
        {
          context: 'Points',
          resources: ['積分計畫', '發放授權', '積分帳戶', '積分交易'].map((name) => ({
            name,
            content: (
              <Link
                to="/points"
                search={{ workspace: org, organization: org }}
                className={className}
              >
                {m.open_points_page()}
              </Link>
            ),
          })),
        },
        {
          context: 'Platform',
          resources: [
            {
              name: '裝置定位',
              content: (
                <Link to="/tools/geolocation" search={search} className={className}>
                  {m.device_location()}
                </Link>
              ),
            },
            {
              name: '距離',
              content: (
                <Link to="/tools/distance" search={search} className={className}>
                  {m.measure_distance()}
                </Link>
              ),
            },
            {
              name: '氣象',
              content: (
                <Link to="/tools/climate" search={search} className={className}>
                  {m.weather()}
                </Link>
              ),
            },
          ],
        },
      ]}
    />
  )
}

function RepositoryGroupSettingsLink({
  subject,
  ownerId,
  search,
}: {
  subject: string
  ownerId: string
  search: { workspace?: string; team?: string }
}) {
  const id = useId()
  const [repositoryId, setRepositoryId] = useState('')
  const directory = useWritableRepositories(subject, ownerId)
  const selected = directory.repositories.find((repository) => repository.id === repositoryId)
  return (
    <div className="grid w-full gap-2 border-t pt-3">
      <WritableRepositoryPicker
        directory={directory}
        id={id}
        value={repositoryId}
        onChange={setRepositoryId}
      />
      {selected ? (
        <Link
          to="/repositories/$ownerId/$repositoryId/settings"
          params={{ ownerId, repositoryId: selected.id }}
          search={{ ...search, panel: undefined }}
          hash="line-group-settings"
          className={buttonVariants({
            variant: 'outline',
            size: 'lg',
            className: 'justify-self-start',
          })}
        >
          {m.repository_line_group_settings()}
        </Link>
      ) : (
        <Button variant="outline" size="lg" className="justify-self-start" disabled>
          {m.repository_line_group_settings()}
        </Button>
      )}
    </div>
  )
}
