import { HumanPanel } from '../../features/resource/human/resource-human.entry'
import { createFileRoute } from '@tanstack/react-router'
import { CheckoutUpdates } from '../resource/financial/resource-checkout-updates-content.view'
import { isOrganizationId } from '../../../../contexts/governance/contracts/organization-client.api'

import { RepositoryActivity } from '../../features/repository/repository-public.entry'
import { useRepositoryPageContext } from '../../layouts/repository/repository-context.model'

function RepositoryActivityPage() {
  const { ownerId, repositoryId, subject } = useRepositoryPageContext()
  const { session } = Route.useSearch()
  return (
    <RepositoryActivity
      key={ownerId + '/' + repositoryId + '/' + (session ?? '')}
      sessionId={session}
      renderParticipation={(generation, sessions) => (
        <HumanPanel
          key={JSON.stringify([subject, ownerId, repositoryId, generation])}
          {...{ subject, ownerId, repositoryId, generation, sessions }}
        />
      )}
      renderReviews={
        isOrganizationId(ownerId)
          ? (ids) => (
              <CheckoutUpdates
                subject={subject}
                ids={ids}
                organizationId={ownerId}
                repositoryId={repositoryId}
              />
            )
          : undefined
      }
      {...{ ownerId, repositoryId, subject }}
    />
  )
}

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/actions/activity',
)({
  validateSearch: (raw): { session?: string } =>
    typeof raw.session === 'string' && /^[a-f0-9]{64}$/.test(raw.session)
      ? { session: raw.session }
      : {},
  component: RepositoryActivityPage,
})
