import { RepositoryPulse } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryPulsePage({
  days,
  periodLinks,
  renderIssue,
}: Pick<
  import('react').ComponentProps<typeof RepositoryPulse>,
  'days' | 'periodLinks' | 'renderIssue'
>) {
  return (
    <RepositoryPulse
      {...useRepositoryPageContext()}
      days={days}
      periodLinks={periodLinks}
      renderIssue={renderIssue}
    />
  )
}
