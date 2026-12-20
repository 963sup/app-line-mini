import type { ComponentProps } from 'react'
import { RepositoryPulse } from '../../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../../layouts/repository/repository-context.model'

export function RepositoryPulsePage({
  days,
  periodLinks,
  renderIssue,
  renderPull,
}: Pick<
  ComponentProps<typeof RepositoryPulse>,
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
