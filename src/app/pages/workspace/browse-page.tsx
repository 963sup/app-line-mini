import type { ReactNode } from 'react'
import { failureText } from '../../feedback/failure-text'
import { NotificationFeed } from '../../features/notification'
import { useProjectList } from '../../features/project'
import { useRepositoryList } from '../../features/repository'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import type { AssignmentNotice } from '../../../contexts/notification/contracts/client'

type ResourceLinks = {
  repository: (ownerId: string, repositoryId: string, name: string) => ReactNode
  project: (ownerId: string, number: number, title: string) => ReactNode
  notice: (notice: AssignmentNotice) => ReactNode
}

export function BrowsePage({
  section,
  title,
  links,
}: {
  section: string
  title: string
  links: ResourceLinks
}) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, resourceOwners, directory } = session
  return (
    <div className="grid min-w-0 gap-5">
      <h1>{title}</h1>
      {section === 'feed' ? (
        <NotificationFeed subject={account.id} renderNotice={links.notice} />
      ) : (
        <>
          {section === 'issues' && <p>選擇儲存庫以查看其中的 Issues。</p>}
          {section === 'discussions' && <p>選擇儲存庫以查看其中的 Discussions。</p>}
          {directory?.isError && <p role="alert">{failureText(directory.error)}</p>}
          {directory?.isPending && <p role="status">載入帳戶中…</p>}
          {resourceOwners.map(({ id, name }) => (
            <section key={id} className="grid min-w-0 gap-2">
              <h2 className="break-words text-lg font-semibold">{name}</h2>
              {section === 'projects' ? (
                <Projects subject={account.id} ownerId={id} renderLink={links.project} />
              ) : (
                <Repositories subject={account.id} ownerId={id} renderLink={links.repository} />
              )}
            </section>
          ))}
        </>
      )}
    </div>
  )
}

function Repositories({
  subject,
  ownerId,
  renderLink,
}: {
  subject: string
  ownerId: string
  renderLink: ResourceLinks['repository']
}) {
  const query = useRepositoryList(subject, ownerId)
  return (
    <ResourceList query={query} empty="目前沒有可瀏覽的儲存庫。">
      {query.data?.repositories.map(({ id, name }) => (
        <li key={id}>{renderLink(ownerId, id, name)}</li>
      ))}
    </ResourceList>
  )
}

function Projects({
  subject,
  ownerId,
  renderLink,
}: {
  subject: string
  ownerId: string
  renderLink: ResourceLinks['project']
}) {
  const query = useProjectList(subject, ownerId)
  return (
    <ResourceList query={query} empty="目前沒有可瀏覽的專案。">
      {query.data?.projects.map(({ number, title }) => (
        <li key={number}>{renderLink(ownerId, number, title)}</li>
      ))}
    </ResourceList>
  )
}

function ResourceList({
  query,
  empty,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown }
  empty: string
  children?: ReactNode[]
}) {
  if (query.isPending) return <p role="status">載入資源中…</p>
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (!children?.length) return <p className="text-muted-foreground">{empty}</p>
  return <ul className="grid gap-2 break-words [&_a]:underline">{children}</ul>
}
