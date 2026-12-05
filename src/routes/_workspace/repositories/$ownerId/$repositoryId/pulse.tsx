import { createFileRoute } from '@tanstack/react-router'
import { RepositoryPulse } from '../../../../../contexts/repository/ui'
import { useRepositoryPage } from './-repository-context'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/pulse')({
  validateSearch: (input: Record<string, unknown>): { days?: 7 | 30 } => ({
    days: String(input.days) === '30' ? 30 : undefined,
  }),
  component: Page,
})
function Page() {
  return <RepositoryPulse {...useRepositoryPage()} days={Route.useSearch().days ?? 7} />
}
