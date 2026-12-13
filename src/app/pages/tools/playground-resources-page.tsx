import * as m from '@/app/i18n/generated/messages.js'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import type {
  SearchHit,
  SearchSort,
  ResourceView,
} from '../../../contexts/explore/contracts/client'
import type { NotificationFilters } from '../../../contexts/notification/contracts/client'
import { isOrganizationId, type FollowList } from '../../../contexts/account/contracts/client'
import {
  AccountGovernance,
  AccountManagement,
  Achievements,
  GistOperations,
  PersonalProfile,
  ProfileStatusEditor,
  PublicProfile,
  SponsorOperations,
  TeamSettings,
  useOwnPublicProfile,
} from '../../features/account'
import { EnterpriseAffiliation, OwnerOperations } from '../../features/account/ownership'
import { AccessInvitations, CollaboratorInvitation, Members } from '../../features/iam'
import { LineGroupNotifications } from '../../features/interaction'
import {
  ActionsUsage,
  IssueTemplateLibrary,
  NamedAccess,
  PopularRepositories,
  ProfileContributions,
  ProfileStars,
  RepositoryAccessSettings,
  RepositoryActions,
  RepositoryActivity,
  RepositoryAddressSettings,
  RepositoryCheckInButtons,
  RepositoryContributors,
  RepositoryDiscussions,
  RepositoryIssues,
  RepositoryLabels,
  RepositoryMilestones,
  RepositoryPeople,
  RepositoryPulse,
  RepositoryRows,
  RepositorySettings,
  RepositoryStar,
  RepositoryWiki,
  RepositoryVersions,
  SourceInsights,
  CommunityStandards,
  type StarFilters,
} from '../../features/repository'
import { RepositoryEvidencePicker } from '../../features/content/file'
import {
  AnnouncementInbox,
  AnnouncementLookup,
  RepositoryAnnouncements,
} from '../../features/content/announcement'
import { RepositoryContracts } from '../../features/contract'
import { NotificationCenter, RepositoryWatch } from '../../features/notification'
import { BrowseResources, GlobalResources, ResourceSearch } from '../../features/explore'
import {
  ChatImport,
  ConversationDigestOperations,
  ConversationReviews,
} from '../../features/conversation'
import { Appointments, AppointmentAgenda } from '../../features/schedule/appointment'
import {
  ExpenseLookup,
  PersonalExpenseOperations,
  RepositoryExpenseClaims,
} from '../../features/finance/expense-claim'
import {
  CalendarEntryOperationPicker,
  RepositoryCalendarEntries,
} from '../../features/schedule/calendar-entry'
import { calendarEntryResources } from '../../../contexts/schedule/contracts/client'
import { KnowledgeEntries } from '../../features/knowledge'
import { PointsOperations, PointsWalletList } from '../../features/points'
import { RecognitionReview } from '../../workflows/contract-registration'
import { ContractItemTraces } from '../../widgets/contract-trace'
import { OrganizationInsights } from '../../widgets/organization'
import { IssueMentionPicker } from '../../widgets/issue-mentions'
import { RichMenuEditor } from '../../features/rich-menu'
import { ClimateTool } from '../../features/tools/cwa'
import { DistanceTool } from '../../features/tools/google-maps'
import { GeolocationTool } from '../../features/tools/geolocation'
import {
  PlaygroundAccountScope,
  PlaygroundFollowUp,
  type AccountSelection,
} from '../../workflows/playground'
import { RepositoryOperationScope, type RepositorySelection } from '../../workflows/repository'
import {
  ProjectOperationScope,
  ProjectLifecycleOperations,
  ProjectItemOperations,
  ProjectViewOperations,
} from '../../workflows/project'
import { AddIssueToProject } from '../../features/project'
import { TaskList } from '../../features/project/task'
import { LinkedRepositories } from '../../widgets/project-repositories'
import { toolLabel } from './tool-label'
import { ToolsCatalog, type ToolGroup } from './tools-catalog-page'
import type { PlaygroundSession } from './playground-types'

const FinancialOperationsWorkspace = lazy(async () => ({
  default: (await import('../../workflows/finance')).FinancialOperationsWorkspace,
}))

/** Only the opened resource mounts its actual source Feature and queries. */
function OperationPanel({
  operations,
  children,
}: {
  operations: readonly string[]
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap gap-1 text-xs" aria-label={m.operation()}>
        {operations.map((operation) => (
          <span key={operation} className="rounded border px-2 py-1">
            {toolLabel(operation)}
          </span>
        ))}
      </div>
      <Button variant="outline" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? m.collapse_operations() : m.direct_operation()}
      </Button>
      {open && (
        <div className="min-w-0 border-t pt-3">
          <Suspense fallback={<p role="status">{m.loading_source_operation()}</p>}>
            {children}
          </Suspense>
        </div>
      )}
    </div>
  )
}

function TeamOperations({ subject, selection }: { subject: string; selection: AccountSelection }) {
  const { account, teams, refresh } = selection
  const [id, setId] = useState('')
  if (account.kind === 'User') return null
  const owned = teams.filter((entry) => entry.ownerAccountId === account.id)
  const team = owned.find((entry) => entry.id === id)
  return (
    <div className="grid gap-3">
      <AccountManagement
        panel="teams"
        accountId={account.id}
        subject={subject}
        kind={account.kind}
        name={account.name}
        teams={teams}
        onAccountChanged={refresh}
      />
      <label>
        {m.team()}
        <NativeSelect value={team?.id ?? ''} onChange={(event) => setId(event.target.value)}>
          <NativeSelectOption value="">{m.select_team()}</NativeSelectOption>
          {owned.map((entry) => (
            <NativeSelectOption key={entry.id} value={entry.id}>
              {entry.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      {team && (
        <div key={team.id} className="grid gap-2">
          <TeamSettings subject={subject} teams={owned} team={team} />
          <Members subject={subject} accountId={account.id} teamId={team.id} />
          {account.kind === 'Enterprise' && (
            <AccountGovernance
              subject={subject}
              accountId={account.id}
              teamId={team.id}
              view="organizations"
            />
          )}
          <LineGroupNotifications subject={subject} resource={{ kind: 'Team', id: team.id }} />
        </div>
      )}
    </div>
  )
}

function ProfileOperations({ session }: { session: PlaygroundSession }) {
  const { account, accounts, refreshSession } = session
  const { profileQuery, refreshProfile } = useOwnPublicProfile(account.id)
  return (
    <PersonalProfile
      account={account}
      bio={profileQuery.data ? (profileQuery.data.profile.bio ?? '') : undefined}
      details={profileQuery.data?.profile}
      onNameChange={() => {
        refreshSession()
        void refreshProfile()
      }}
      statusEditor={
        <ProfileStatusEditor
          subject={account.id}
          status={profileQuery.data?.profile.status}
          ready={!!profileQuery.data}
          organizations={accounts.filter((entry) => entry.kind === 'Organization')}
          refresh={refreshProfile}
        />
      }
      achievementsLink={null}
      showAchievementSummary={false}
      followLinks={null}
      organizations={null}
    />
  )
}

function FollowOperations({ subject }: { subject: string }) {
  const [id, setId] = useState(subject)
  const [target, setTarget] = useState(subject)
  const [tab, setTab] = useState<FollowList>()
  return (
    <div className="grid gap-2">
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          setTarget(id.trim())
          setTab(undefined)
        }}
      >
        <label>
          {m.user_id()}
          <Input value={id} required onChange={(event) => setId(event.target.value)} />
        </label>
        <Button type="submit">{m.view_public_profile()}</Button>
      </form>
      {target && (
        <PublicProfile
          key={target}
          subject={subject}
          profileId={target}
          tab={tab}
          renderPerson={(person) => (
            <Button
              type="button"
              variant="link"
              onClick={() => {
                setId(person.id)
                setTarget(person.id)
                setTab(undefined)
              }}
            >
              {person.displayName}
            </Button>
          )}
          renderTab={(value) => (
            <Button
              type="button"
              variant="outline"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
            >
              {value === 'following' ? m.following_list() : m.followers()}
            </Button>
          )}
        />
      )}
    </div>
  )
}

function IssueOperations({
  selection,
  owners,
}: {
  selection: RepositorySelection
  owners: PlaygroundSession['owners']
}) {
  const { subject, ownerId, repositoryId, repository, canWrite } = selection
  const [number, setNumber] = useState<number>()
  const [term, setTerm] = useState('')
  const [closed, setClosed] = useState(false)
  return (
    <div className="grid min-w-0 gap-2">
      {number !== undefined && (
        <Button variant="outline" onClick={() => setNumber(undefined)}>
          {m.back_issues()}
        </Button>
      )}
      <RepositoryIssues
        key={number ?? 'list'}
        subject={subject}
        ownerId={ownerId}
        repositoryId={repositoryId}
        canWrite={canWrite}
        archived={!!repository.archived}
        issueNumber={number}
        list={
          number === undefined
            ? {
                view: 'all',
                heading: 'Issue 清單',
                closed,
                term,
                onTerm: setTerm,
                onState: setClosed,
              }
            : undefined
        }
        renderIssueActions={(issueId) => (
          <AddIssueToProject
            subject={subject}
            ownerId={ownerId}
            issueId={issueId}
            owners={owners}
          />
        )}
        renderIssueLink={(value) => (
          <Button variant="link" onClick={() => setNumber(value)}>
            {m.view_number({ number: value })}
          </Button>
        )}
        renderRelation={(relation) =>
          relation.repositoryId === repositoryId ? (
            <Button variant="link" onClick={() => setNumber(relation.number)}>
              #{relation.number} {relation.title}
            </Button>
          ) : (
            <span>
              {relation.ownerId} / {relation.repositoryId} · #{relation.number} {relation.title}
            </span>
          )
        }
        renderEvidence={(evidence) => (
          <a
            className="underline"
            href={
              '/api/repository/files/download?' +
              new URLSearchParams({
                repositoryId,
                fileId: evidence.fileId,
                revisionId: evidence.revisionId,
              })
            }
          >
            {evidence.title}
          </a>
        )}
        renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
        evidencePicker={<RepositoryEvidencePicker scope={{ subject, repositoryId }} />}
      />
    </div>
  )
}

function DiscussionOperations({ selection }: { selection: RepositorySelection }) {
  const { subject, repositoryId, repository, canWrite } = selection
  const [number, setNumber] = useState<number>()
  return (
    <div className="grid gap-2">
      {number !== undefined && (
        <Button variant="outline" onClick={() => setNumber(undefined)}>
          {m.back_discussions()}
        </Button>
      )}
      <RepositoryDiscussions
        key={number ?? 'list'}
        scope={{ subject, repositoryId }}
        renderMentionPicker={(insert) => <IssueMentionPicker subject={subject} insert={insert} />}
        number={number}
        canManage={canWrite}
        archived={!!repository.archived}
        renderThread={(value, title) => (
          <Button variant="link" onClick={() => setNumber(value)}>
            #{value} {title}
          </Button>
        )}
        renderIssue={(value) => <span>Issue #{value}</span>}
      />
    </div>
  )
}

function WikiOperations({ selection }: { selection: RepositorySelection }) {
  const [page, setPage] = useState<{ slug: string; version?: number }>()
  return (
    <div className="grid gap-2">
      {page && (
        <Button variant="outline" onClick={() => setPage(undefined)}>
          {m.back_wiki_list()}
        </Button>
      )}
      <RepositoryWiki
        key={JSON.stringify(page ?? null)}
        scope={{ subject: selection.subject, repositoryId: selection.repositoryId }}
        slug={page?.slug}
        version={page?.version}
        canWrite={selection.canWrite}
        renderPage={(slug, label, version) => (
          <Button variant="link" onClick={() => setPage({ slug, version })}>
            {label}
          </Button>
        )}
      />
    </div>
  )
}

function ContractOperations({ selection }: { selection: RepositorySelection }) {
  const { subject, ownerId, repositoryId, canWrite } = selection
  const [contractId, setContractId] = useState<string>()
  const scope = { subject, ownerId, repositoryId }
  return (
    <div className="grid gap-2">
      {contractId && (
        <Button variant="outline" onClick={() => setContractId(undefined)}>
          {m.back_contract_list()}
        </Button>
      )}
      <RepositoryContracts
        key={contractId ?? 'list'}
        scope={scope}
        contractId={contractId}
        evidencePicker={canWrite ? <RepositoryEvidencePicker scope={scope} /> : undefined}
        renderContract={(id, title) => (
          <Button variant="link" onClick={() => setContractId(id)}>
            {title}
          </Button>
        )}
        renderEvidence={(evidence) => (
          <a
            className="underline"
            href={
              '/api/repository/files/download?' +
              new URLSearchParams({
                repositoryId,
                fileId: evidence.fileId,
                revisionId: evidence.revisionId,
              })
            }
          >
            {m.download_evidence()}
          </a>
        )}
        renderItemTraces={(item) => (
          <ContractItemTraces
            {...scope}
            {...item}
            canEdit={canWrite}
            renderIssue={(number, title) => (
              <span>
                #{number} {title}
              </span>
            )}
          />
        )}
      />
    </div>
  )
}

function ActionsOperations({ selection }: { selection: RepositorySelection }) {
  const [runId, setRunId] = useState<string>()
  const { subject, ownerId, repositoryId } = selection
  return (
    <div className="grid gap-2">
      {runId && (
        <Button variant="outline" onClick={() => setRunId(undefined)}>
          {m.back_run_records()}
        </Button>
      )}
      <RepositoryActions
        subject={subject}
        ownerId={ownerId}
        repositoryId={repositoryId}
        runId={runId}
        renderRun={(id, label) => (
          <Button variant="link" onClick={() => setRunId(id)}>
            {label}
          </Button>
        )}
      />
      <ActionsUsage subject={subject} ownerId={ownerId} repositoryId={repositoryId} />
    </div>
  )
}

function PulseOperations({ selection }: { selection: RepositorySelection }) {
  const [days, setDays] = useState<7 | 30>(7)
  return (
    <RepositoryPulse
      ownerId={selection.ownerId}
      subject={selection.subject}
      repositoryId={selection.repositoryId}
      days={days}
      periodLinks={
        <>
          {([7, 30] as const).map((period) => (
            <Button
              key={period}
              variant="outline"
              aria-pressed={period === days}
              onClick={() => setDays(period)}
            >
              {m.days_count({ count: period })}
            </Button>
          ))}
        </>
      }
      renderIssue={(number) => <span>Issue #{number}</span>}
    />
  )
}

function StarListOperations({ subject }: { subject: string }) {
  const [filters, setFilters] = useState<StarFilters>({})
  return (
    <ProfileStars
      subject={subject}
      filters={filters}
      onFilter={(key, value) => setFilters((current) => ({ ...current, [key]: value }))}
      renderLink={(repository) => <span>{repository.name}</span>}
    />
  )
}

function InvitationReceipt({ subject }: { subject: string }) {
  const [draft, setDraft] = useState('')
  const [token, setToken] = useState('')
  return (
    <div className="grid gap-2">
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          const value = draft.trim()
          setToken(value.includes('#invite=') ? value.split('#invite=')[1] : value)
        }}
      >
        <label>
          {m.invitation_link_or_token()}
          <Input required value={draft} onChange={(event) => setDraft(event.target.value)} />
        </label>
        <Button type="submit">{m.preview_invitation()}</Button>
      </form>
      {/^[a-f0-9]{64}$/.test(token) && (
        <CollaboratorInvitation
          key={token}
          subject={subject}
          token={token}
          renderRepository={(owner, repository) => (
            <span className="break-all">
              {owner} / {repository}
            </span>
          )}
        />
      )}
    </div>
  )
}

function NotificationOperations({ subject }: { subject: string }) {
  const [filters, setFilters] = useState<NotificationFilters>({})
  return (
    <NotificationCenter
      subject={subject}
      filters={filters}
      onFilters={(patch) => setFilters((current) => ({ ...current, ...patch, cursor: undefined }))}
      onPage={(cursor, sort) => setFilters((current) => ({ ...current, cursor, sort }))}
      renderFilter={(view, unread, label, current) => (
        <Button
          variant="outline"
          aria-pressed={current}
          onClick={() =>
            setFilters((old) => ({
              ...old,
              cursor: undefined,
              panel: undefined,
              view: view === 'saved' || view === 'done' ? view : undefined,
              unread: unread || undefined,
            }))
          }
        >
          {label}
        </Button>
      )}
      renderSource={(notice) => (
        <span>
          #{notice.number} {notice.title}
        </span>
      )}
      renderWatched={(repository) => <span>{repository.repositoryName}</span>}
      lineSettings={
        <LineGroupNotifications subject={subject} resource={{ kind: 'User', id: subject }} />
      }
      invitations={<AccessInvitations subject={subject} />}
    />
  )
}

function SearchOperations({ subject }: { subject: string }) {
  const [settings, setSettings] = useState<{
    term: string
    sort: SearchSort
    kind?: SearchHit['kind']
  }>({ term: '', sort: 'best-match' })
  return (
    <ResourceSearch
      subject={subject}
      term={settings.term}
      onSearch={(term) => setSettings((old) => ({ ...old, term }))}
      renderHit={(hit) => <span>{hit.title}</span>}
      options={{ sort: settings.sort, kind: settings.kind, onChange: setSettings }}
    />
  )
}

function GlobalResourceOperations({ subject }: { subject: string }) {
  const [kind, setKind] = useState<Exclude<ResourceView['kind'], 'project'>>('repository')
  return (
    <div className="grid gap-2">
      <label>
        {m.resource_type()}
        <NativeSelect
          value={kind}
          onChange={(event) => {
            const value = event.target.value
            if (value === 'repository' || value === 'issue' || value === 'discussion')
              setKind(value)
          }}
        >
          <NativeSelectOption value="repository">{m.repository()}</NativeSelectOption>
          <NativeSelectOption value="issue">Issue</NativeSelectOption>
          <NativeSelectOption value="discussion">{m.discussions()}</NativeSelectOption>
        </NativeSelect>
      </label>
      <GlobalResources
        key={kind}
        subject={subject}
        view={{ kind }}
        renderHit={(hit) => <span>{hit.title}</span>}
      />
    </div>
  )
}

function directGroups(session: PlaygroundSession): ToolGroup[] {
  const { account, accounts, owners, defaultOwner } = session
  const subject = account.id
  const panel = (name: string, operations: readonly string[], children: ReactNode) => ({
    name,
    content: <OperationPanel operations={operations}>{children}</OperationPanel>,
  })
  const repo = (render: (selection: RepositorySelection) => ReactNode, create = false) => (
    <RepositoryOperationScope
      subject={subject}
      owners={owners}
      defaultOwner={defaultOwner}
      create={create}
      render={render}
    />
  )
  const owner = (
    render: (selection: AccountSelection) => ReactNode,
    kind?: 'Organization' | 'Enterprise',
  ) => (
    <PlaygroundAccountScope
      subject={subject}
      accounts={accounts}
      defaultAccount={defaultOwner}
      kind={kind}
      render={render}
    />
  )
  const project = (
    render: React.ComponentProps<typeof ProjectOperationScope>['render'],
    create = false,
  ) => (
    <ProjectOperationScope
      subject={subject}
      owners={accounts.filter(({ kind }) => kind === 'User' || kind === 'Organization')}
      defaultOwner={defaultOwner}
      create={create}
      render={render}
    />
  )
  const scope = (selection: RepositorySelection) => ({
    subject,
    ownerId: selection.ownerId,
    repositoryId: selection.repositoryId,
  })
  const repositorySettings = (selection: RepositorySelection) => (
    <>
      <p>
        {m.current_label()}
        {selection.repository.name} · {selection.repository.archived ? m.archive() : m.enable()}
      </p>
      {selection.canOwn && (
        <RepositorySettings
          subject={subject}
          ownerId={selection.ownerId}
          id={selection.repositoryId}
          governanceVersion={selection.repository.governanceVersion ?? 0}
          name={selection.repository.name}
          owners={owners}
          archived={!!selection.repository.archived}
          visibility={selection.repository.visibility}
          onDelete={selection.onDeleted}
          onTransfer={selection.onTransferred}
        />
      )}
      {selection.canMaintain && (
        <>
          <RepositoryAddressSettings
            subject={subject}
            ownerId={selection.ownerId}
            id={selection.repositoryId}
            governanceVersion={selection.repository.governanceVersion ?? 0}
            field="description"
            address={selection.repository.description}
            archived={!!selection.repository.archived}
          />
          <RepositoryAddressSettings
            subject={subject}
            ownerId={selection.ownerId}
            id={selection.repositoryId}
            governanceVersion={selection.repository.governanceVersion ?? 0}
            address={selection.repository.address}
            addressCenter={selection.repository.addressCenter}
            addressRadiusMeters={selection.repository.addressRadiusMeters}
            archived={!!selection.repository.archived}
          />
        </>
      )}
      {!selection.canMaintain && <p>{m.scope_cannot_manage_settings()}</p>}
    </>
  )
  return [
    {
      context: 'Account',
      resources: [
        panel(
          '組織團隊',
          ['建立', '查閱', '更名', '設定上層', '刪除'],
          owner(
            (selection) => <TeamOperations subject={subject} selection={selection} />,
            'Organization',
          ),
        ),
        panel(
          '企業團隊',
          ['建立', '查閱', '更名', '刪除', '連結組織', '解除連結'],
          owner(
            (selection) => <TeamOperations subject={subject} selection={selection} />,
            'Enterprise',
          ),
        ),
        panel(
          'Owner',
          ['查閱', '授予', '移除', '移轉'],
          owner(({ account }) => <OwnerOperations subject={subject} accountId={account.id} />),
        ),
        panel(
          '企業歸附',
          ['查閱', '歸附', '解除歸附'],
          owner(
            ({ account, accounts }) => (
              <EnterpriseAffiliation subject={subject} organization={account} accounts={accounts} />
            ),
            'Organization',
          ),
        ),
        panel(
          '個人資料',
          ['查閱', '更新', '設定狀態', '清除狀態'],
          <ProfileOperations session={session} />,
        ),
        panel('追蹤關係', ['查閱', '追蹤', '取消追蹤'], <FollowOperations subject={subject} />),
        { id: 'account.gist', name: 'Gist', content: <GistOperations subject={subject} /> },
        {
          id: 'account.sponsorPage',
          name: '贊助頁',
          content: <SponsorOperations subject={subject} resource="page" />,
        },
        {
          id: 'account.sponsorBookmark',
          name: '贊助收藏',
          content: <SponsorOperations subject={subject} resource="bookmark" />,
        },
        panel('成就', ['查閱'], <Achievements uid={subject} />),
      ],
    },
    {
      context: 'IAM',
      resources: [
        panel(
          '組織成員',
          ['查閱', '新增', '移除'],
          owner(
            ({ account }) => <Members subject={subject} accountId={account.id} />,
            'Organization',
          ),
        ),
        panel(
          '企業成員',
          ['查閱', '新增', '移除'],
          owner(
            ({ account }) => <Members subject={subject} accountId={account.id} />,
            'Enterprise',
          ),
        ),
        panel(
          '團隊成員',
          ['查閱', '授予', '撤銷'],
          owner(({ account }) => <Members subject={subject} accountId={account.id} teamsOnly />),
        ),
        panel(
          '組織邀請',
          ['查閱', '發送', '撤銷'],
          owner(
            ({ account }) => <AccessInvitations subject={subject} ownerId={account.id} />,
            'Organization',
          ),
        ),
        panel(
          '企業邀請',
          ['查閱', '發送', '撤銷'],
          owner(
            ({ account }) => <AccessInvitations subject={subject} ownerId={account.id} />,
            'Enterprise',
          ),
        ),
        panel(
          '儲存庫邀請',
          ['查閱', '發送', '建立連結', '撤銷'],
          repo((selection) => (
            <AccessInvitations {...scope(selection)} archived={!!selection.repository.archived} />
          )),
        ),
        panel('邀請收件匣', ['查閱', '接受'], <AccessInvitations subject={subject} />),
        panel('邀請連結', ['預覽', '兌換'], <InvitationReceipt subject={subject} />),
      ],
    },
    {
      context: 'Repository',
      resources: [
        panel(
          '儲存庫',
          [
            '建立',
            '查閱',
            '更名',
            '更新描述',
            '更新地址',
            '可見性',
            '封存',
            '解除封存',
            '移轉',
            '刪除',
          ],
          repo(repositorySettings, true),
        ),
        panel(
          'Issue',
          [
            '建立',
            '查閱',
            'repository.issue.edit',
            '指派',
            '留言',
            '關閉',
            '重開',
            '證據連結',
            '子問題',
            '依賴關係',
          ],
          repo((selection) => <IssueOperations selection={selection} owners={owners} />),
        ),
        panel(
          'Issue 模板',
          ['建立', '查閱', '更新', '刪除', '辨識'],
          <IssueTemplateLibrary subject={subject} />,
        ),
        panel(
          '討論',
          [
            '建立',
            '查閱',
            '留言',
            '分類',
            '設定答案',
            '清除答案',
            '關閉',
            '重開',
            '建立 Issue',
            '公告修訂',
            '公告撤回',
            '公告已讀',
          ],
          repo((selection) => <DiscussionOperations selection={selection} />),
        ),
        panel(
          '標籤',
          ['建立', '查閱', '更新', '刪除'],
          repo((selection) => (
            <RepositoryLabels scope={scope(selection)} canWrite={selection.canWrite} />
          )),
        ),
        panel(
          '里程碑',
          ['建立', '查閱', '更新', '關閉', '重開', '刪除'],
          repo((selection) => (
            <RepositoryMilestones scope={scope(selection)} canWrite={selection.canWrite} />
          )),
        ),
        panel(
          'Wiki',
          ['建立', '查閱', '修訂', '更名', '版次'],
          repo((selection) => <WikiOperations selection={selection} />),
        ),
        panel(
          'Version control',
          [
            'repository.versionControl.read',
            'repository.versionControl.initialize',
            'repository.branch.create',
            'repository.branch.push',
            'repository.fork.create',
            'repository.pullRequest.create',
            'repository.pullRequest.close',
            'repository.pullRequest.merge',
          ],
          repo((selection) => (
            <RepositoryVersions
              key={JSON.stringify(scope(selection))}
              scope={scope(selection)}
              renderRepository={(ownerId, repositoryId, label) => (
                <span>
                  {label} · {ownerId}/{repositoryId}
                </span>
              )}
            />
          )),
        ),
        panel(
          'Community insights',
          ['repository.community.insights'],
          repo((selection) => (
            <SourceInsights
              scope={scope(selection)}
              section="community"
              renderIssue={(_, __, number, title) => (
                <span>
                  #{number} {title}
                </span>
              )}
            />
          )),
        ),
        panel(
          'Community standards',
          ['repository.versionControl.read'],
          repo((selection) => (
            <CommunityStandards
              scope={scope(selection)}
              description={selection.repository.description}
              browse={null}
            />
          )),
        ),
        panel(
          'Traffic',
          ['repository.traffic.read'],
          repo((selection) => (
            <SourceInsights
              scope={scope(selection)}
              section="traffic"
              renderIssue={(_, __, number, title) => (
                <span>
                  #{number} {title}
                </span>
              )}
            />
          )),
        ),
        panel(
          'Dependency',
          ['repository.dependency.read'],
          repo((selection) => (
            <SourceInsights
              scope={scope(selection)}
              section="dependency"
              renderIssue={(_, __, number, title) => (
                <span>
                  #{number} {title}
                </span>
              )}
            />
          )),
        ),
        panel(
          'Actions metrics',
          ['repository.actionRun.metrics'],
          repo((selection) => (
            <>
              <SourceInsights
                scope={scope(selection)}
                section="actions"
                renderIssue={(_, __, number, title) => (
                  <span>
                    #{number} {title}
                  </span>
                )}
              />
              <SourceInsights
                scope={scope(selection)}
                section="actions"
                performance
                renderIssue={(_, __, number, title) => (
                  <span>
                    #{number} {title}
                  </span>
                )}
              />
            </>
          )),
        ),
        panel(
          '直接存取',
          ['查閱', '授予', '撤銷', '設定角色'],
          repo((selection) => (
            <NamedAccess {...scope(selection)} archived={!!selection.repository.archived} />
          )),
        ),
        panel(
          '團隊授權',
          ['查閱', '授予', '撤銷'],
          owner(
            ({ account }) => (
              <RepositoryAccessSettings
                organizationId={account.id}
                subject={subject}
                section="roles"
              />
            ),
            'Organization',
          ),
        ),
        panel(
          '基礎權限',
          ['查閱', '設定'],
          owner(
            ({ account }) => (
              <RepositoryAccessSettings
                organizationId={account.id}
                subject={subject}
                section="base"
              />
            ),
            'Organization',
          ),
        ),
        panel(
          '儲存庫人員',
          ['查閱', '搜尋'],
          repo((selection) => (
            <RepositoryPeople {...scope(selection)} renderPerson={(_, name) => name} />
          )),
        ),
        panel(
          '星標',
          ['查閱', '加星', '取消星標'],
          repo((selection) => (
            <RepositoryStar subject={subject} repositoryId={selection.repositoryId} />
          )),
        ),
        panel('星標清單', ['查閱', '建立', '設定收錄'], <StarListOperations subject={subject} />),
        panel(
          '熱門儲存庫',
          ['查閱'],
          <PopularRepositories
            subject={subject}
            ownerId={subject}
            viewAll={null}
            renderLink={(entry) => entry.name}
          />,
        ),
        panel(
          '個人儲存庫',
          ['查閱'],
          <RepositoryRows subject={subject} renderLink={(entry) => entry.name} />,
        ),
        panel(
          '簽到簽退',
          ['簽到', '簽退', '查閱', '參與日曆'],
          repo((selection) =>
            !isOrganizationId(selection.ownerId) ? (
              <p>{m.check_in_org_only()}</p>
            ) : (
              <>
                <RepositoryCheckInButtons
                  {...scope(selection)}
                  archived={!!selection.repository.archived}
                />
                <RepositoryActivity {...scope(selection)} />
              </>
            ),
          ),
        ),
        panel(
          '貢獻者',
          ['查閱'],
          repo((selection) => <RepositoryContributors {...scope(selection)} />),
        ),
        panel(
          '個人貢獻',
          ['摘要', '明細'],
          <ProfileContributions
            subject={subject}
            profileId={subject}
            renderLink={(issue) => (
              <span>
                #{issue.number} {issue.title}
              </span>
            )}
          />,
        ),
        panel(
          '活動概況',
          ['查閱'],
          repo((selection) => <PulseOperations selection={selection} />),
        ),
        panel(
          'Actions 執行紀錄',
          ['清單', '明細', '用量', '設定觸發條件'],
          repo((selection) => <ActionsOperations selection={selection} />),
        ),
      ],
    },
    {
      context: 'Project',
      resources: [
        panel(
          '個人待辦',
          ['清單', '建立', '編輯', '完成', '重新開啟', '刪除'],
          <TaskList scope={{ subject, ownerId: subject }} />,
        ),
        panel(
          '待辦',
          ['清單', '建立', '編輯', '結案'],
          repo((selection) => <TaskList scope={scope(selection)} />),
        ),
        panel(
          '專案',
          ['清單', '建立', '查閱', '更新名稱', '設定公開性', '關閉', '重新開啟', '刪除'],
          project((selection) => <ProjectLifecycleOperations {...selection} />, true),
        ),
        panel(
          '專案項目',
          [
            '查閱',
            '建立草稿',
            '轉為 Issue',
            '解除 Issue 收錄',
            '封存',
            '還原',
            '新增欄位',
            '更新欄位',
            '刪除欄位',
            '設定欄位值',
          ],
          project((selection) => <ProjectItemOperations {...selection} />),
        ),
        panel(
          '專案視圖',
          ['查閱', '新增', '更新', '刪除'],
          project((selection) => <ProjectViewOperations {...selection} />),
        ),
        panel(
          '專案儲存庫連結',
          ['連結', '解除連結'],
          project((selection) =>
            selection.manage ? (
              <LinkedRepositories
                subject={subject}
                ownerId={selection.ownerId}
                project={selection.project}
              />
            ) : (
              <p role="status">{m.no_project_manage()}</p>
            ),
          ),
        ),
      ],
    },
    {
      context: 'Contract',
      resources: [
        panel(
          '合約',
          ['建立', '查閱', '追加履約標的', '版次', '追溯連結', '解除追溯'],
          repo((selection) => <ContractOperations selection={selection} />),
        ),
        panel(
          '合約辨識',
          ['辨識', '登錄', '追加履約標的'],
          <RecognitionReview subject={subject} ownerId={defaultOwner} />,
        ),
      ],
    },
    {
      context: 'Notification',
      resources: [
        panel(
          '通知',
          ['查閱', '標為已讀', '儲存', '完成'],
          <NotificationOperations subject={subject} />,
        ),
        panel(
          '訂閱',
          ['查閱', '關注', '取消關注'],
          repo((selection) => (
            <RepositoryWatch subject={subject} repositoryId={selection.repositoryId} />
          )),
        ),
      ],
    },
    {
      context: 'Interaction',
      resources: [
        panel(
          '個人 LINE 群組綁定',
          ['查閱', '綁定', '解除', '設定狀態', '設定能力'],
          <LineGroupNotifications subject={subject} resource={{ kind: 'User', id: subject }} />,
        ),
        panel(
          '組織 LINE 群組綁定',
          ['查閱', '綁定', '解除', '設定狀態', '設定能力'],
          owner(
            ({ account }) => (
              <LineGroupNotifications
                subject={subject}
                resource={{ kind: 'Organization', id: account.id }}
              />
            ),
            'Organization',
          ),
        ),
        panel(
          '企業 LINE 群組綁定',
          ['查閱', '綁定', '解除', '設定狀態', '設定能力'],
          owner(
            ({ account }) => (
              <LineGroupNotifications
                subject={subject}
                resource={{ kind: 'Enterprise', id: account.id }}
              />
            ),
            'Enterprise',
          ),
        ),
        panel(
          '儲存庫 LINE 群組綁定',
          ['查閱', '綁定', '解除', '設定狀態', '設定能力'],
          repo((selection) => (
            <LineGroupNotifications
              subject={subject}
              resource={{ kind: 'Repository', id: selection.repositoryId }}
              repositoryStatus={JSON.stringify([
                selection.ownerId,
                selection.repository.archived,
                selection.repository.visibility?.visible,
              ])}
            />
          )),
        ),
        panel(
          '專案 LINE 群組綁定',
          ['查閱', '綁定', '解除', '設定狀態', '設定能力'],
          project(({ project, manage }) =>
            manage ? (
              <LineGroupNotifications
                subject={subject}
                resource={{ kind: 'Project', id: project.id }}
              />
            ) : (
              <p role="status">{m.no_project_manage()}</p>
            ),
          ),
        ),
        panel('LINE 圖文選單', ['編輯', '預覽', '匯出'], <RichMenuEditor />),
      ],
    },
    {
      context: 'Explore',
      resources: [
        panel(
          '資源探索',
          ['瀏覽'],
          <BrowseResources subject={subject} renderHit={(hit) => hit.title} />,
        ),
        panel(
          '全域搜尋',
          ['搜尋', '排序', '篩選', '儲存搜尋'],
          <SearchOperations subject={subject} />,
        ),
        panel('全域資源清單', ['查閱', '分頁'], <GlobalResourceOperations subject={subject} />),
      ],
    },
    {
      context: 'Conversation',
      resources: [
        panel('聊天紀錄', ['匯入', '預覽', '篩選'], <ChatImport />),
        panel('群組事項審核', ['查閱', '確認', '拒絕'], <ConversationReviews subject={subject} />),
        {
          id: 'conversation.digestSubscription',
          name: '群組摘要',
          content: <ConversationDigestOperations subject={subject} />,
        },
      ],
    },
    {
      context: 'Automation',
      resources: [
        panel(
          '後續工作',
          ['執行', '查閱收據'],
          repo((selection) => <PlaygroundFollowUp selection={selection} />),
        ),
      ],
    },
    {
      context: 'Content',
      resources: [
        panel(
          '公告',
          ['發布', '修訂', '撤回', '清單', '查閱', 'Feed'],
          repo((selection) => (
            <>
              <RepositoryAnnouncements scope={scope(selection)} />
              <AnnouncementLookup scope={scope(selection)} />
            </>
          )),
        ),
        panel('個人公告', ['查閱', '標為已讀'], <AnnouncementInbox subject={subject} />),
      ],
    },
    {
      context: 'Analytics',
      resources: [
        panel(
          '組織洞察',
          ['查閱'],
          owner(
            ({ account }) => <OrganizationInsights subject={subject} id={account.id} />,
            'Organization',
          ),
        ),
      ],
    },
    {
      context: 'Schedule',
      resources: [
        ...(
          [
            { kind: 'event', name: '行程' },
            { kind: 'reminder', name: '提醒' },
          ] as const
        ).map(({ kind, name }) => ({
          id: calendarEntryResources[kind],
          name,
          content: (
            <CalendarEntryOperationPicker
              kind={kind}
              render={(operation) =>
                repo((selection) => (
                  <RepositoryCalendarEntries
                    key={selection.repositoryId}
                    scope={scope(selection)}
                    kind={kind}
                    operation={operation}
                  />
                ))
              }
            />
          ),
        })),
        panel(
          '個人行程',
          ['建立', '查閱', '改期', '取消'],
          <Appointments scope={{ subject, ownerId: subject }} />,
        ),
        panel(
          '正式行程',
          ['安排', '查閱', '改期', '取消', '摘要'],
          repo((selection) => (
            <>
              <Appointments scope={scope(selection)} />
              <AppointmentAgenda scope={scope(selection)} />
            </>
          )),
        ),
      ],
    },
    {
      context: 'Finance',
      resources: [
        ...(
          [
            [
              'Points 預算',
              'budget',
              ['finance.budget.create', 'finance.budget.read', 'finance.budget.adjust'],
            ],
            [
              'Points 撥配',
              'allocation',
              [
                'finance.allocation.list',
                'finance.allocation.allocate',
                'finance.allocation.reclaim',
                'finance.allocation.readHistorical',
                'finance.allocation.recover',
              ],
            ],
            [
              'Points 請款',
              'request',
              [
                'finance.request.submit',
                'finance.request.read',
                'finance.request.list',
                'finance.request.withdraw',
              ],
            ],
            ['Points 審批', 'review', ['finance.request.approve', 'finance.request.reject']],
            ['Points 獎勵', 'reward', ['finance.reward.recipients', 'finance.reward.grant']],
            ['本人財務歷史', 'history', ['finance.request.history']],
            [
              'Points 對帳',
              'reconcile',
              ['finance.disbursement.reconcile', 'finance.disbursement.reverse'],
            ],
          ] as const
        ).map(([name, mode, operations]) =>
          panel(
            name,
            operations,
            <FinancialOperationsWorkspace
              subject={subject}
              accounts={accounts}
              defaultAccount={defaultOwner}
              mode={mode}
            />,
          ),
        ),

        panel(
          '報銷',
          ['申報', '查閱', '核准', '駁回', '彙總'],
          repo((selection) => (
            <>
              <RepositoryExpenseClaims
                scope={scope(selection)}
                evidencePicker={<RepositoryEvidencePicker scope={scope(selection)} />}
              />
              <ExpenseLookup scope={scope(selection)} />
            </>
          )),
        ),
        {
          id: 'finance.personalExpenseReview',
          name: '個人報銷審核',
          content: <PersonalExpenseOperations subject={subject} review />,
        },
        {
          id: 'finance.personalExpenseClaim',
          name: '個人報銷',
          content: <PersonalExpenseOperations subject={subject} />,
        },
      ],
    },
    {
      context: 'Knowledge',
      resources: [
        panel(
          '知識條目',
          ['建立草稿', '查閱', '驗證', '發布', '撤回'],
          repo((selection) => (
            <KnowledgeEntries
              scope={scope(selection)}
              canManage={selection.canWrite}
              evidencePicker={<RepositoryEvidencePicker scope={scope(selection)} />}
            />
          )),
        ),
      ],
    },
    {
      context: 'Points',
      resources: [
        panel('個人積分帳戶', ['points.account.list'], <PointsWalletList subject={subject} />),
        ...(
          [
            ['積分計畫', 'program', ['points.program.create']],
            ['積分帳戶', 'account', ['points.account.read']],
            ['發放授權', 'authorization', ['points.authorization.set']],
            [
              '積分交易',
              'transaction',
              [
                'points.transaction.grant',
                'points.transaction.deduct',
                'points.transaction.reverse',
              ],
            ],
          ] as const
        ).map(([name, resource, ids]) =>
          panel(
            name,
            ids,
            owner(
              ({ account }) => {
                const issuer = account.kind === 'Enterprise' ? account.id : account.enterpriseId
                return issuer ? (
                  <PointsOperations
                    key={account.id}
                    subject={subject}
                    enterpriseId={issuer}
                    organizationId={account.kind === 'Organization' ? account.id : undefined}
                    resource={resource}
                  />
                ) : (
                  <p>{m.org_not_affiliated()}</p>
                )
              },
              resource === 'program' || resource === 'authorization' ? 'Enterprise' : undefined,
            ),
          ),
        ),
      ],
    },
    {
      context: 'Platform',
      resources: [
        panel('裝置定位', ['取得定位'], <GeolocationTool />),
        panel('距離', ['測距'], <DistanceTool />),
        panel('氣象', ['查閱預報'], <ClimateTool />),
      ],
    },
  ]
}

/** Merge presentation slots only. Project is deliberately not part of the local additions. */
export function LocalToolsCatalog({
  session,
  groups,
  demoLink,
}: {
  session: PlaygroundSession
  groups: readonly ToolGroup[]
  demoLink?: ReactNode
}) {
  const additions = directGroups(session)
  const resourceKey = (resource: ToolGroup['resources'][number]) => resource.id ?? resource.name
  const merged = groups.map((group) => {
    const extra = additions.find((entry) => entry.context === group.context)?.resources
    if (!extra) return group
    return {
      ...group,
      resources: [
        ...group.resources.map((resource) => {
          const direct = extra.find((entry) => resourceKey(entry) === resourceKey(resource))
          if (!direct) return resource
          return {
            ...resource,
            content: (
              <>
                {resource.content}
                {direct.content}
              </>
            ),
          }
        }),
        ...extra.filter(
          (entry) =>
            !group.resources.some((resource) => resourceKey(resource) === resourceKey(entry)),
        ),
      ],
    }
  })
  return <ToolsCatalog groups={merged} demoLink={demoLink} />
}
