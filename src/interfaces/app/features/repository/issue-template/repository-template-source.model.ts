import { useRepository } from '../repository-use-repository.model'
import { readPersonalIssueTemplates } from '../../../../../contexts/collaboration/adapters/outbound/persistence/repository/firestore/repository-issue-templates.browser.ts'

export function useIssueTemplates(subject: string) {
  const repository = useRepository()
  return repository.useView('templates', {
    queryKey: repository.sources.templates(subject),
    queryFn: () => readPersonalIssueTemplates(subject),
  })
}
