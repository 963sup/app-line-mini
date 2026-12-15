import { RepositoryPulse } from '../../features/repository'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context'

export function RepositoryPulsePage({
  days,
  periodLinks,
  renderIssue,
  renderPull,
}: Pick<
  import('react').ComponentProps<typeof RepositoryPulse>,
  'days' | 'periodLinks' | 'renderIssue' | 'renderPull'
>) {
  return (
    <RepositoryPulse
      {...useRepositoryPageContext()}
      days={days}
      periodLinks={periodLinks}
      renderIssue={renderIssue}
      renderPull={renderPull}
    />
  )
}
