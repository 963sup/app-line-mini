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
  tools: '業務工具',
  capabilities: '完整能力',
  demo: 'Demo 資源',
  scenarios: '業務情境',
  activity: '操作與事件',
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
            {label}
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
  const selectOrg = <p className="text-sm text-muted-foreground">請選擇組織帳戶。</p>
  const selectEnterprise = <p className="text-sm text-muted-foreground">請選擇企業帳戶。</p>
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
                        查閱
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
                    查閱組織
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
                        查閱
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
                    查閱企業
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
                  開啟團隊頁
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
                  開啟團隊頁
                </Link>
              ) : (
                selectEnterprise
              ),
            },
            {
              name: '個人資料',
              content: (
                <Link to="/profile" search={search} className={className}>
                  查閱個人資料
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
                  查閱名冊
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
                  開啟邀請頁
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
                  瀏覽
                </Link>
              ),
            },
            {
              name: 'Issue 模板',
              content: (
                <Link to="/tools/templates" search={search} className={className}>
                  Issue 模板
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
                  瀏覽
                </Link>
              ),
            },
            {
              name: '待辦',
              content: (
                <Link to="/tools/tasks" search={search} className={className}>
                  開啟待辦頁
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
                  辨識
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
                  查閱收件匣
                </Link>
              ),
            },
            {
              name: '訂閱',
              content: (
                <Link to="/notifications" search={{ panel: 'subscriptions' }} className={className}>
                  開啟訂閱頁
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
                  開啟綁定設定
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
                  開啟綁定設定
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
                  開啟綁定設定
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
                  <p>請選擇個人或組織帳戶。</p>
                ),
            },
            {
              name: 'LINE 圖文選單',
              content: (
                <Link to="/rich-menu" search={search} className={className}>
                  LINE 圖文選單編輯器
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
                  瀏覽
                </Link>
              ),
            },
            {
              name: '全域搜尋',
              content: (
                <Link to="/search" className={className}>
                  搜尋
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
                  匯入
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
                <p className="text-sm text-muted-foreground">於本機 Playground 直接操作。</p>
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
                  <p role="status">載入業務帳戶…</p>
                ) : (
                  <p role="status">無法取得可用的業務帳戶。</p>
                ),
            },
            {
              name: '公告',
              content: (
                <>
                  <Link to="/tools/announcements" search={search} className={className}>
                    開啟公告頁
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
                  查閱統計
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
                    開啟行事曆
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
                    開啟提醒頁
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
                    帳表
                  </Link>
                  <Link to="/tools/finance-applications" search={search} className={className}>
                    申請
                  </Link>
                  <Link to="/tools/finance-approvals" search={search} className={className}>
                    審批
                  </Link>
                  <Link to="/tools/finance-reconciliation" search={search} className={className}>
                    對帳
                  </Link>
                  <Link to="/tools/finance-budget" search={search} className={className}>
                    預算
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
                <p className="text-sm text-muted-foreground">於本機 Playground 直接操作。</p>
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
                開啟積分頁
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
                  裝置定位
                </Link>
              ),
            },
            {
              name: '距離',
              content: (
                <Link to="/tools/distance" search={search} className={className}>
                  測距
                </Link>
              ),
            },
            {
              name: '氣象',
              content: (
                <Link to="/tools/climate" search={search} className={className}>
                  氣象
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
          儲存庫 LINE 群組設定
        </Link>
      ) : (
        <Button variant="outline" size="lg" className="justify-self-start" disabled>
          儲存庫 LINE 群組設定
        </Button>
      )}
    </div>
  )
}
