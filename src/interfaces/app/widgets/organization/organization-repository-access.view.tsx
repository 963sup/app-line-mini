import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { useRepositoryChangeRefresh } from '@/interfaces/app/workflows/repository-changes/repository-changes-public.entry'
import {
  RepositoryAccessSettings,
  useRepositoryList,
} from '@/interfaces/app/features/repository/repository-public.entry'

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
  if (isError) return <p role="alert">{m.repository_access_load_error()}</p>
  if (!data) return <p role="status">{m.loading_access_settings()}</p>
  if (!data.canCreate) return <p>{m.org_management_required()}</p>

  return (
    <RepositoryAccessSettings
      organizationId={id}
      section={section}
      subject={subject}
      onAccessChanged={refreshAfterAccessChange}
    />
  )
}
