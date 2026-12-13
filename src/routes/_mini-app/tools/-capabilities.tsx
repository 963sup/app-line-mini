import * as m from '@/app/i18n/generated/messages.js'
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
          {m.identity_personal_settings()}
        </Link>,
        <Link to="/profile">{m.personal_profile_following()}</Link>,
        <Link to="/profile" search={{ tab: 'achievements' }}>
          {m.achievements()}
        </Link>,
        <Link to="/gists">Gists</Link>,
        <Link to="/sponsors">Sponsors</Link>,
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'settings' }}
          >
            {m.organization_governance()}
          </Link>
        ),
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'teams' }}
          >
            {m.organization_team()}
          </Link>
        ),
        enterprise && (
          <Link
            to="/enterprises/$enterpriseId"
            params={enterprise}
            search={{ workspace: enterpriseId, team: undefined, section: 'organizations' }}
          >
            {m.enterprise_with_organizations()}
          </Link>
        ),
        enterprise && (
          <Link
            to="/enterprises/$enterpriseId"
            params={enterprise}
            search={{ workspace: enterpriseId, team: undefined, section: 'teams' }}
          >
            {m.enterprise_team()}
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
            {m.organization_members_owners()}
          </Link>
        ),
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'people', people: 'invitations' }}
          >
            {m.manage_organization_invitations()}
          </Link>
        ),
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/settings"
            params={repository}
            search={{ ...search, panel: 'access' }}
          >
            {m.repository_roles_grants_invitations()}
          </Link>
        ),
        <Link to="/notifications">{m.accept_invitation()}</Link>,
      ],
    },
    {
      name: 'Repository',
      title: '儲存庫協作',
      entries: [
        <Link to="/browse/$section" params={{ section: 'repositories' }}>
          {m.browse_repositories()}
        </Link>,
        <Link to="/profile" search={{ tab: 'stars' }}>
          {m.repository_stars()}
        </Link>,
        repository && (
          <>
            <Link
              to="/repositories/$ownerId/$repositoryId/settings"
              params={repository}
              search={search}
            >
              {m.repository_general_settings()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/issues"
              params={repository}
              search={search}
            >
              {m.issue_work_evidence()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/discussions"
              params={repository}
              search={search}
            >
              {m.discussions_answers()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/labels"
              params={repository}
              search={search}
            >
              {m.label()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/milestones"
              params={repository}
              search={search}
            >
              {m.milestone()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/wiki"
              params={repository}
              search={search}
            >
              {m.wiki_and_revisions()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/activity"
              params={repository}
              search={search}
            >
              {m.attendance_and_activity()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/pulse"
              params={repository}
              search={search}
            >
              {m.activity_overview()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/insights/$section"
              params={{ ...repository, section: 'contributors' }}
              search={search}
            >
              {m.contributors()}
            </Link>
            <Link
              to="/repositories/$ownerId/$repositoryId/actions"
              params={repository}
              search={search}
            >
              {m.actions_run_records()}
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
          {m.browse_projects()}
        </Link>,
        project && (
          <Link to="/projects/$ownerId/$projectNumber" params={project} search={search}>
            {m.project_items_drafts_views()}
          </Link>
        ),
        project && (
          <Link to="/projects/$ownerId/$projectNumber/settings" params={project} search={search}>
            {m.project_settings_repository_links()}
          </Link>
        ),
        <Link to="/tools/tasks" search={search}>
          {m.tasks()}
        </Link>,
      ],
    },
    {
      name: 'Contract',
      title: '合約與履約',
      entries: [
        <Link to="/tools/recognition" search={search}>
          {m.recognize_register_contract()}
        </Link>,
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/contracts"
            params={repository}
            search={search}
          >
            {m.contract_item_issue_trace()}
          </Link>
        ),
      ],
    },
    {
      name: 'Notification',
      title: '通知與訂閱',
      entries: [
        <Link to="/notifications">{m.notification_inbox()}</Link>,
        <Link to="/notifications" search={{ panel: 'watching' }}>
          {m.watched_repositories_zh()}
        </Link>,
        <Link to="/notifications" search={{ panel: 'subscriptions' }}>
          {m.notification_subscriptions_zh()}
        </Link>,
        repository && (
          <Link to="/repositories/$ownerId/$repositoryId" params={repository} search={search}>
            {m.repository_watch()}
          </Link>
        ),
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/settings"
            params={repository}
            search={search}
            hash="line-group-settings"
          >
            {m.line_group_delivery_settings()}
          </Link>
        ),
      ],
    },
    {
      name: 'Interaction',
      title: 'LINE 群組交互',
      entries: [
        <Link to="/profile" search={{ tab: 'settings' }} hash="line-group-settings">
          {m.personal_group_settings()}
        </Link>,
        organization && (
          <Link
            to="/organizations/$organizationId"
            params={organization}
            search={{ ...search, section: 'settings' }}
            hash="line-group-settings"
          >
            {m.organization_group_settings()}
          </Link>
        ),
        enterprise && (
          <Link
            to="/enterprises/$enterpriseId"
            params={enterprise}
            search={{ workspace: enterpriseId, team: undefined, section: 'settings' }}
            hash="line-group-settings"
          >
            {m.enterprise_group_settings()}
          </Link>
        ),
        project && (
          <Link to="/projects/$ownerId/$projectNumber/settings" params={project} search={search}>
            {m.project_group_settings()}
          </Link>
        ),
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/settings"
            params={repository}
            search={search}
            hash="line-group-settings"
          >
            {m.repository_group_channel()}
          </Link>
        ),
      ],
    },
    {
      name: 'Explore',
      title: '探索與搜尋',
      entries: [
        <Link to="/explore">{m.explore_resources()}</Link>,
        <Link to="/search">{m.global_search()}</Link>,
        <Link to="/feed">{m.activity_feed()}</Link>,
      ],
    },
    {
      name: 'Conversation',
      title: '對話與來源',
      entries: [
        <Link to="/tools/chat-import">{m.chat_import()}</Link>,
        <Link to="/notifications">{m.group_item_review()}</Link>,
        <Link to="/">{m.home_timeline()}</Link>,
        <Link to="/reminders">{m.daily_group_digest_reminders()}</Link>,
      ],
    },
    {
      name: 'Automation',
      title: '自動化',
      entries: [<Link to="/reminders">{m.configure_daily_digest()}</Link>],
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
          {m.announcement_publish_withdraw()}
        </Link>,
        repository && (
          <Link
            to="/repositories/$ownerId/$repositoryId/content/files"
            params={repository}
            search={search}
          >
            {m.files_upload_download_revisions()}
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
            {m.organization_visible_resources()}
          </Link>
        ),
      ],
    },
    {
      name: 'Schedule',
      title: '行程與提醒',
      entries: [
        <Link to="/tools/calendar" search={search}>
          {m.calendar_date_schedules()}
        </Link>,
        repository && appointmentId && (
          <Link
            to="/tools/calendar"
            search={{ ...search, repository: repository.repositoryId, appointment: appointmentId }}
          >
            {m.demo_official_schedule()}
          </Link>
        ),
        <Link to="/reminders">{m.reminder_items()}</Link>,
      ],
    },
    {
      name: 'Finance',
      title: '財務管理',
      entries: [
        <Link to="/tools/finance-ledger" search={search}>
          {m.ledger()}
        </Link>,
        <Link to="/tools/finance-applications" search={search}>
          {m.applications()}
        </Link>,
        <Link to="/tools/finance-approvals" search={search}>
          {m.approvals()}
        </Link>,
        <Link to="/tools/finance-reconciliation" search={search}>
          {m.reconciliation()}
        </Link>,
        <Link to="/tools/finance-budget" search={search}>
          {m.budget()}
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
          {m.points_plans_accounts_transactions()}
        </Link>,
      ],
    },
    {
      name: 'Platform',
      title: '平台輔助工具',
      entries: [
        <Link to="/rich-menu">{m.rich_menu_editor()}</Link>,
        <Link to="/tools/geolocation">{m.device_location()}</Link>,
        <Link to="/tools/distance">{m.measure_distance()}</Link>,
        <Link to="/tools/climate">{m.weather()}</Link>,
        <Link to="/tools/templates">{m.issue_template()}</Link>,
      ],
    },
  ]

  return (
    <section className="grid gap-4" aria-labelledby="playground-capabilities">
      <h1 id="playground-capabilities">{m.full_capabilities()}</h1>
      {(!repository || !project || !enterprise) && <p>{m.open_seed_url()}</p>}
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
                {!available.length && !note && <p>{m.demo_org_required()}</p>}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
