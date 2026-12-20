import { Link, useNavigate } from '@tanstack/react-router'
import { lazy, useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { failureText } from '../../feedback/feedback-failure-text.model'
import { CreateOwnerAccount } from '../../features/account/directory/account-directory.entry'
import { LineGroupNotifications } from '../../features/interaction/interaction-public.entry'
import {
  RepositoryCreateForm,
  useRepositoryList,
} from '../../features/repository/repository-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'

const Projects = lazy(() => import('./global-line-project-binding.view'))
const titles = {
  'bind-project': m.project,
  'new-organization': m.create_organization,
  'new-enterprise': m.create_enterprise,
  organizations: m.organizations,
  enterprises: m.enterprises,
  'organization-team': m.organization_teams_nav,
  'enterprise-team': m.enterprise_teams_nav,
  'new-repository': m.create_repository,
  repositories: m.repositories,
  bind: m.bind_group,
}

export default function LineManagement({
  action,
  groupId,
}: {
  action: keyof typeof titles
  groupId?: string
}) {
  const session = useMiniAppContext()
  const navigate = useNavigate()
  const [choice, setChoice] = useState<'repositories' | 'bind-project' | 'new-repository'>(
    'repositories',
  )
  const mode = action === 'bind' ? choice : action
  const [owner, setOwner] = useState<string>()
  const directory = session?.directory
  if (!session || !directory) return <p>{m.sign_in_required()}</p>
  if (directory.isError) return <p role="alert">{failureText(directory.error)}</p>
  if (directory.isPending || directory.isPlaceholderData)
    return <p role="status">{m.loading_accounts()}</p>
  if (directory.data?.state !== 'ready')
    return <p role="alert">{m.account_management_required()}</p>
  const subject = session.account.id
  const resource =
    action === 'bind-project' ||
    action === 'repositories' ||
    action === 'new-repository' ||
    action === 'bind'
  const enterprise = action === 'enterprises' || action === 'enterprise-team'
  const teams = action === 'organization-team' || action === 'enterprise-team'
  const accounts = directory.data.accounts.filter((row) => {
    if (resource) return row.kind !== 'Enterprise'
    if (action === 'new-organization') return row.id === subject
    if (action === 'new-enterprise') return row.kind === 'Organization' && row.canCreateEnterprise
    return row.kind === (enterprise ? 'Enterprise' : 'Organization')
  })
  const selected = accounts.find((row) => row.id === owner)
  const title = titles[action]()
  return (
    <section className="mx-auto grid w-full max-w-lg gap-4 ui-panel-spacious">
      <h1 className="text-xl font-semibold">{title}</h1>
      {action === 'bind-project' && <p>{m.bind_group()}</p>}
      {teams && <p>{m.create_team()}</p>}
      {!accounts.length && (
        <p role="status">
          {m.no_accounts({ kind: action === 'new-enterprise' ? m.organizations() : title })}
        </p>
      )}
      {resource && selected ? (
        <div className="grid gap-3">
          <Button variant="outline" onClick={() => setOwner(undefined)}>
            {m.switch_account()} · {selected.name}
          </Button>
          {action === 'bind' && (
            <div className="flex flex-wrap gap-2">
              {(['repositories', 'bind-project', 'new-repository'] as const).map((value) => (
                <Button
                  key={value}
                  variant="outline"
                  aria-pressed={choice === value}
                  onClick={() => setChoice(value)}
                >
                  {titles[value]()}
                </Button>
              ))}
            </div>
          )}
          {mode === 'bind-project' ? (
            <Projects key={selected.id} subject={subject} ownerId={selected.id} groupId={groupId} />
          ) : (
            <Repositories
              key={selected.id + ':' + mode}
              subject={subject}
              owner={selected}
              create={mode === 'new-repository'}
              groupId={groupId}
            />
          )}
        </div>
      ) : (
        accounts.map((row) => {
          const search = {
            workspace: row.id,
            team: undefined,
            section: teams ? 'teams' : undefined,
          }
          if (action === 'new-organization' || action === 'new-enterprise')
            return (
              <div key={row.id}>
                <h2>{row.name}</h2>
                <CreateOwnerAccount
                  selected={row}
                  only={action === 'new-organization' ? 'organization' : 'enterprise'}
                  onCreated={(id) => {
                    void directory.refetch()
                    if (action === 'new-organization')
                      void navigate({
                        to: '/organizations/$organizationId',
                        params: { organizationId: id },
                        search: { workspace: id, team: undefined },
                      })
                    else
                      void navigate({
                        to: '/enterprises/$enterpriseId',
                        params: { enterpriseId: id },
                        search: { workspace: id, team: undefined },
                      })
                  }}
                />
              </div>
            )
          if (resource)
            return (
              <Button key={row.id} variant="outline" onClick={() => setOwner(row.id)}>
                {row.kind === 'User' ? m.personal_account() : m.organization()} · {row.name}
              </Button>
            )
          return enterprise ? (
            <Link
              key={row.id}
              className="underline"
              to="/enterprises/$enterpriseId"
              params={{ enterpriseId: row.id }}
              search={search}
            >
              {row.name}
            </Link>
          ) : (
            <Link
              key={row.id}
              className="underline"
              to="/organizations/$organizationId"
              params={{ organizationId: row.id }}
              search={search}
            >
              {row.name}
            </Link>
          )
        })
      )}
    </section>
  )
}

function Repositories({
  subject,
  owner,
  create,
  groupId,
}: {
  subject: string
  owner: { id: string; name: string }
  create: boolean
  groupId?: string
}) {
  const ownerId = owner.id
  const list = useRepositoryList(subject, ownerId)
  const [target, setTarget] = useState<string>()
  const navigate = useNavigate()
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  if (!list.data || list.isPlaceholderData) return <p role="status">{m.loading_repositories()}</p>
  const rows = list.data.repositories
  if (groupId && target)
    return (
      <>
        <Button variant="outline" onClick={() => setTarget(undefined)}>
          {m.back()}
        </Button>
        <h2 className="font-semibold">{rows.find((row) => row.id === target)?.name ?? target}</h2>
        <LineGroupNotifications
          key={target}
          initialGroupId={groupId}
          resource={{ kind: 'Repository', id: target }}
          subject={subject}
        />
      </>
    )
  if (create)
    return subject === ownerId || list.data.canCreate ? (
      <RepositoryCreateForm
        ownerId={ownerId}
        ownerName={owner.name}
        subject={subject}
        trigger={<Button />}
        label={m.create_repository()}
        initialOpen
        onCreated={async (id) => {
          if (groupId) setTarget(id)
          else
            await navigate({
              to: '/repositories/$ownerId/$repositoryId',
              params: { ownerId, repositoryId: id },
              search: { workspace: ownerId, team: undefined },
            })
        }}
      />
    ) : (
      <p>{m.account_cannot_create_repo()}</p>
    )
  if (!rows.length) return <p>{m.no_repositories()}</p>
  return rows.map((row) =>
    groupId ? (
      <Button key={row.id} variant="outline" onClick={() => setTarget(row.id)}>
        {row.name}
      </Button>
    ) : (
      <Link
        className="underline"
        key={row.id}
        to="/repositories/$ownerId/$repositoryId"
        params={{ ownerId, repositoryId: row.id }}
        search={{ workspace: ownerId, team: undefined }}
      >
        {row.name}
      </Link>
    ),
  )
}
