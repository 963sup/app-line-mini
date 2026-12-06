import { createFileRoute } from '@tanstack/react-router'
import { RepositoryAttendance } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/attendance')({
  component: Attendance,
})

function Attendance() {
  const { ownerId, repositoryId, subject } = useRepositoryPage()
  if (!ownerId.startsWith('organization:')) return <p role="status">此功能適用於組織 Repository。</p>
  return <RepositoryAttendance key={ownerId + '/' + repositoryId} {...{ ownerId, repositoryId, subject }} />
}
