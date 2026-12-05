import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useQueryClient } from '@tanstack/react-query'
import { RepositorySettings } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/settings')({
  component: Settings,
})

function Settings() {
  const {
    subject,
    ownerId,
    repositoryId,
    name,
    canManage,
    archived,
    visibility,
    owners,
    refreshProjects,
  } = useRepositoryPage()
  const client = useQueryClient()
  const navigate = useNavigate()
  if (!canManage) return <p role="status">目前沒有管理此 Repository 的權限。</p>
  return (
    <RepositorySettings
      subject={subject}
      ownerId={ownerId}
      id={repositoryId}
      name={name}
      visibility={visibility}
      owners={owners}
      archived={archived}
      onTransfer={async (destination) => {
        await client.invalidateQueries()
        await navigate({
          to: '/repositories/$ownerId/$repositoryId/settings',
          params: { ownerId: destination, repositoryId },
          replace: true,
        })
      }}
      onDelete={async () => {
        await navigate({
          to: '/',
          replace: true,
        })
        await refreshProjects()
      }}
    />
  )
}
