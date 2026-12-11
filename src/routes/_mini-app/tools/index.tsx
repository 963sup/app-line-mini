import { createFileRoute, Link } from '@tanstack/react-router'
import { isOrganizationId, isOwnerAccountId } from '../../../contexts/account/contracts/client'
import { DemoRoute, PlaygroundJourneyRoute } from './-demo-links'
import { ToolsPage } from '../../../app/pages/tools/tools-page'
import { buttonVariants } from '../../../shadcn/components/ui/button'

const playgroundSections = {
  tools: '業務工具',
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
  const { workspace, team, playground, enterprise, repository, project, appointment } =
    Route.useSearch()
  const search = { workspace, team }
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
      organizationId,
      enterpriseId: enterprise,
      repositoryId: repository,
      projectNumber: project,
      appointmentId: appointment,
    }
    return (
      <div className="grid gap-4">
        {navigation}
        {playground === 'demo' ? (
          <DemoRoute {...locators} />
        ) : (
          <PlaygroundJourneyRoute {...locators} section={playground} />
        )}
      </div>
    )
  }

  return (
    <ToolsPage
      demoLink={navigation}
      additional={[
        {
          title: '帳戶與團隊',
          links: (
            <Link to="/profile" search={search} className={className}>
              個人資料與資源
            </Link>
          ),
        },
        {
          title: '身分與存取',
          links: organizationId ? (
            <Link
              to="/organizations/$organizationId"
              params={{ organizationId }}
              search={{ ...search, section: 'people' }}
              className={className}
            >
              組織成員與邀請
            </Link>
          ) : (
            <p className="text-sm text-muted-foreground">選定組織以管理成員與邀請。</p>
          ),
        },
        {
          title: '儲存庫協作',
          links: (
            <Link
              to="/browse/$section"
              params={{ section: 'repositories' }}
              search={search}
              className={className}
            >
              尋找儲存庫、Issue 與文件
            </Link>
          ),
        },
        {
          title: '合約與履約',
          links: (
            <Link to="/tools/recognition" search={search} className={className}>
              辨識與登錄合約
            </Link>
          ),
        },
        {
          title: '通知與訂閱',
          links: (
            <Link to="/notifications" search={search} className={className}>
              通知收件匣
            </Link>
          ),
        },
        {
          title: 'LINE 群組交互',
          links: (
            <p className="text-sm text-muted-foreground">
              由已授權資源的群組設定管理綁定與渠道能力。
            </p>
          ),
        },
        {
          title: '探索與查詢',
          links: (
            <Link to="/explore" search={search} className={className}>
              探索可見資源
            </Link>
          ),
        },
        {
          title: '自動化',
          links: (
            <p className="text-sm text-muted-foreground">
              跨庫後續工作已有正式 API，操作頁待接線。
            </p>
          ),
        },
        {
          title: '組織洞察',
          links: organizationId ? (
            <Link
              to="/organizations/$organizationId"
              params={{ organizationId }}
              search={{ ...search, section: 'insights' }}
              className={className}
            >
              檢視組織洞察
            </Link>
          ) : (
            <p className="text-sm text-muted-foreground">選定組織以檢視已授權資源的統計。</p>
          ),
        },
        {
          title: '知識管理',
          links: (
            <p className="text-sm text-muted-foreground">
              條目查閱、驗證與發布已有正式 API，操作頁待接線。
            </p>
          ),
        },
      ]}
      schedule={
        <>
          <Link to="/tools/calendar" search={search} className={className}>
            行事曆
          </Link>
          <Link to="/tools/reminders" search={search} className={className}>
            提醒事項
          </Link>
        </>
      }
      project={
        <Link to="/tools/tasks" search={search} className={className}>
          管理待辦
        </Link>
      }
      content={
        <Link to="/tools/announcements" search={search} className={className}>
          管理公告
        </Link>
      }
      conversation={
        <>
          <Link to="/tools/timeline" search={search} className={className}>
            已確認事項時間軸
          </Link>
          <Link to="/tools/chat-import" search={search} className={className}>
            聊天匯入
          </Link>
          <Link to="/tools/attachments" search={search} className={className}>
            群組附件
          </Link>
        </>
      }
      finance={
        <Link to="/tools/expenses" search={search} className={className}>
          報銷與審批
        </Link>
      }
      utilities={
        <>
          <Link to="/tools/geolocation" search={search} className={className}>
            裝置定位
          </Link>
          <Link to="/tools/distance" search={search} className={className}>
            測距
          </Link>
          <Link to="/tools/climate" search={search} className={className}>
            氣象
          </Link>
          <Link to="/tools/recognition" search={search} className={className}>
            辨識
          </Link>
          <Link to="/tools/templates" search={search} className={className}>
            Issue 模板
          </Link>
        </>
      }
    />
  )
}
