import { useRepositoryList } from '@/app/features/repository'
import { useProjectList } from '@/app/features/project'
import { failureText } from '@/app/feedback/failure-text'

export function OrganizationInsights({ id, subject }: { id: string; subject: string }) {
  const repositories = useRepositoryList(subject, id)
  const projects = useProjectList(subject, id, { summaryOnly: true })
  if (repositories.isError || projects.isError)
    return <p role="alert">{failureText(repositories.error ?? projects.error)}</p>
  if (!repositories.data || !projects.data) return <p role="status">載入組織統計中…</p>
  return (
    <section aria-label="Organization Insights">
      <h2>Insights</h2>
      <dl>
        <dt>可見儲存庫</dt>
        <dd>{repositories.data.repositories.length}</dd>
        <dt>可見專案</dt>
        <dd>{projects.data.projects.length}</dd>
      </dl>
    </section>
  )
}
