import { useRepositoryChangeRefresh } from '@/app/workflows/repository-changes'
import { RepositoryAccessSettings, useRepositoryList } from '@/app/features/repository'

export function OrganizationRepositoryAccess({
  id,
  subject,
  section,
}: {
  id: string
  subject: string
  section: 'roles' | 'base'
}) {
  const { refreshAfterAccessChange } = useRepositoryChangeRefresh(subject)
  const { data, isError } = useRepositoryList(subject, id)
  if (isError) return <p role="alert">無法載入儲存庫存取設定。</p>
  if (!data) return <p role="status">載入存取設定…</p>
  if (!data.canCreate) return <p>需要組織管理權限。</p>

  return (
    <RepositoryAccessSettings
      organizationId={id}
      section={section}
      subject={subject}
      onAccessChanged={refreshAfterAccessChange}
    />
  )
}
