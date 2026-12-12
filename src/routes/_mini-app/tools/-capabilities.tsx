import { Link } from '@tanstack/react-router'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'

export function PlaygroundCapabilities({
  organizationId,
  enterpriseId,
  repositoryId,
  projectNumber,
  appointmentId,
}: {
  organizationId?: string
  enterpriseId?: string
  repositoryId?: string
  projectNumber?: string
  appointmentId?: string
}) {
  const organization = organizationId ? { organizationId } : undefined
  const enterprise = enterpriseId ? { enterpriseId } : undefined
  const repository =
    organizationId && repositoryId ? { ownerId: organizationId, repositoryId } : undefined
  const project =
    organizationId && projectNumber ? { ownerId: organizationId, projectNumber } : undefined
  const search = { workspace: organizationId, team: undefined }

  const groups = [
    {
      name: 'Account',
      title: '帳戶與治理',
      entries: [
        <Link to="/profile" search={{ tab: 'settings' }}>
          登入身分與個人設定
        </Link>,
        <Link to="/profile">個人資料與追蹤</Link>,
        <Link to="/profile" search={{ tab: 'achievements' }}>
          成就
        </Link>,
        <Link to="/gists">Gists</Link>,
        <Link to="/sponsors">Sponsors</Link>,
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'settings' }}
          >
            組織治理
          </Link>
        ),
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'teams' }}
          >
            組織團隊
          </Link>
        ),
        enterprise && (
          <Link
            to="/enterprises/$enterpriseId"
            params={enterprise}
            search={{ workspace: enterpriseId, team: undefined, section: 'organizations' }}
          >
            企業與所屬組織
          </Link>
        ),
        enterprise && (
          <Link
            to="/enterprises/$enterpriseId"
            params={enterprise}
            search={{ workspace: enterpriseId, team: undefined, section: 'teams' }}
          >
            企業團隊
          </Link>
        ),
      ],
    },
    {
      name: 'IAM',
      title: '成員與存取',
      entries: [
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'people' }}
          >
            組織成員與 Owner
          </Link>
        ),
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'people', people: 'invitations' }}
          >
            管理組織邀請
          </Link>
        ),
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/settings"
            params={repository}
            search={{ ...search, panel: 'access' }}
          >
            儲存庫角色、團隊授權與邀請
          </Link>
        ),
        <Link to="/notifications">接受邀請</Link>,
      ],
    },
    {
      name: 'Repository',
      title: '儲存庫協作',
      entries: [
        <Link to="/browse/$section" params={{ section: 'repositories' }}>
          瀏覽儲存庫
        </Link>,
        <Link to="/profile" search={{ tab: 'stars' }}>
          儲存庫星標
        </Link>,
        repository && (
          <>
            <Link
              to="/repositories/$ownerId/$repositoryId/settings"
              params={repository}
              search={search}
            >
              儲存庫一般設定
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/issues"
              params={repository}
              search={search}
            >
              Issue、工作關係與證據
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/discussions"
              params={repository}
              search={search}
            >
              討論與答案
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/labels"
              params={repository}
              search={search}
            >
              標籤
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/milestones"
              params={repository}
              search={search}
            >
              里程碑
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/wiki"
              params={repository}
              search={search}
            >
              Wiki 與版次
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/activity"
              params={repository}
              search={search}
            >
              出勤與活動
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/pulse"
              params={repository}
              search={search}
            >
              活動概況
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/insights/$section"
              params={{ ...repository, section: 'contributors' }}
              search={search}
            >
              貢獻者
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/actions"
              params={repository}
              search={search}
            >
              Actions 執行紀錄
            </Link>
          </>
        ),
      ],
    },
    {
      name: 'Project',
      title: '專案與待辦',
      entries: [
        <Link to="/browse/$section" params={{ section: 'projects' }}>
          瀏覽專案
        </Link>,
        project && (
          <Link to="/projects/$ownerId/$projectNumber" params={project} search={search}>
            專案項目、草稿與視圖
          </Link>
        ),
        project && (
          <Link to="/projects/$ownerId/$projectNumber/settings" params={project} search={search}>
            專案設定與儲存庫關聯
          </Link>
        ),
        <Link to="/tools/tasks" search={search}>
          待辦
        </Link>,
      ],
    },
    {
      name: 'Contract',
      title: '合約與履約',
      entries: [
        <Link to="/tools/recognition" search={search}>
          辨識與登錄合約
        </Link>,
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/contracts"
            params={repository}
            search={search}
          >
            合約、履約標的與 Issue 追溯
          </Link>
        ),
      ],
    },
    {
      name: 'Notification',
      title: '通知與訂閱',
      entries: [
        <Link to="/notifications">通知收件匣</Link>,
        <Link to="/notifications" search={{ panel: 'watching' }}>
          追蹤中的儲存庫
        </Link>,
        <Link to="/notifications" search={{ panel: 'subscriptions' }}>
          通知訂閱
        </Link>,
        repository && (
          <Link to="/repositories/$ownerId/$repositoryId" params={repository} search={search}>
            儲存庫 Watch
          </Link>
        ),
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/settings"
            params={repository}
            search={search}
            hash="line-group-settings"
          >
            LINE 群組派送設定
          </Link>
        ),
      ],
    },
    {
      name: 'Interaction',
      title: 'LINE 群組交互',
      entries: [
        <Link to="/profile" search={{ tab: 'settings' }} hash="line-group-settings">
          個人群組設定
        </Link>,
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'settings' }}
            hash="line-group-settings"
          >
            組織群組設定
          </Link>
        ),
        enterprise && (
          <Link
            to="/enterprises/$enterpriseId"
            params={enterprise}
            search={{ workspace: enterpriseId, team: undefined, section: 'settings' }}
            hash="line-group-settings"
          >
            企業群組設定
          </Link>
        ),
        project && (
          <Link to="/projects/$ownerId/$projectNumber/settings" params={project} search={search}>
            專案群組設定
          </Link>
        ),
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/settings"
            params={repository}
            search={search}
            hash="line-group-settings"
          >
            儲存庫群組綁定與渠道能力
          </Link>
        ),
      ],
    },
    {
      name: 'Explore',
      title: '探索與搜尋',
      entries: [
        <Link to="/explore">探索資源</Link>,
        <Link to="/search">全域搜尋</Link>,
        <Link to="/feed">活動 Feed</Link>,
      ],
    },
    {
      name: 'Conversation',
      title: '對話與來源',
      entries: [
        <Link to="/tools/chat-import">聊天匯入</Link>,
        <Link to="/notifications">群組事項審核</Link>,
        <Link to="/">首頁時間軸</Link>,
        <Link to="/reminders">群組每日摘要與提醒</Link>,
      ],
    },
    {
      name: 'Automation',
      title: '自動化',
      entries: [<Link to="/reminders">設定每日摘要與提醒</Link>],
      note: (
        <>
          跨庫後續工作透過 <code>POST /api/automation/follow-ups</code> 操作。
        </>
      ),
    },
    {
      name: 'Content',
      title: '公告與檔案',
      entries: [
        <Link to="/tools/announcements" search={search}>
          公告發布與撤回
        </Link>,
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/content/files"
            params={repository}
            search={search}
          >
            檔案上傳、下載與固定版次
          </Link>
        ),
      ],
    },
    {
      name: 'Analytics',
      title: '組織洞察',
      entries: [
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'insights' }}
          >
            組織可見資源統計
          </Link>
        ),
      ],
    },
    {
      name: 'Schedule',
      title: '行程與提醒',
      entries: [
        <Link to="/tools/calendar" search={search}>
          行事曆與日期行程
        </Link>,
        repository && appointmentId && (
          <Link
            to="/tools/calendar"
            search={{ ...search, repository: repository.repositoryId, appointment: appointmentId }}
          >
            示範正式行程
          </Link>
        ),
        <Link to="/reminders">提醒事項</Link>,
      ],
    },
    {
      name: 'Finance',
      title: '財務管理',
      entries: [
        <Link to="/tools/finance-ledger" search={search}>
          帳表
        </Link>,
        <Link to="/tools/finance-applications" search={search}>
          申請
        </Link>,
        <Link to="/tools/finance-approvals" search={search}>
          審批
        </Link>,
        <Link to="/tools/finance-reconciliation" search={search}>
          對帳
        </Link>,
        <Link to="/tools/finance-budget" search={search}>
          預算
        </Link>,
      ],
    },
    {
      name: 'Knowledge',
      title: '知識管理',
      entries: [],
      note: (
        <>
          草擬、驗證、發布和撤回條目透過 <code>POST /api/knowledge/entries</code> 操作。
        </>
      ),
    },
    {
      name: 'Points',
      title: '企業積分帳本',
      entries: [
        <Link to="/points" search={{ workspace: organizationId, organization: organizationId }}>
          積分計畫、帳戶與交易
        </Link>,
      ],
    },
    {
      name: 'Platform',
      title: '平台輔助工具',
      entries: [
        <Link to="/rich-menu">LINE 圖文選單編輯器</Link>,
        <Link to="/tools/geolocation">裝置定位</Link>,
        <Link to="/tools/distance">測距</Link>,
        <Link to="/tools/climate">氣象</Link>,
        <Link to="/tools/templates">Issue 模板</Link>,
      ],
    },
  ]

  return (
    <section className="grid gap-4" aria-labelledby="playground-capabilities">
      <h1 id="playground-capabilities" className="text-2xl font-semibold">
        完整能力
      </h1>
      {(!repository || !project || !enterprise) && (
        <p>開啟種子指令輸出的網址，即可使用需要示範資源的入口。</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map(({ name, title, entries, note }) => {
          const available = entries.filter(Boolean)
          return (
            <Card key={name}>
              <CardHeader>
                <CardTitle>
                  <h2>
                    {name} · {title}
                  </h2>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 [&_a]:text-primary [&_a]:underline">
                {available.map((entry, index) => (
                  <div key={index} className="grid gap-2">
                    {entry}
                  </div>
                ))}
                {note && <p className="text-sm text-muted-foreground">{note}</p>}
                {!available.length && !note && <p>需要示範組織。</p>}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
