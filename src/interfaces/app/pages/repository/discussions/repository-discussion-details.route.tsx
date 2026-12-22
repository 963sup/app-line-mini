import { RepositoryItemShare } from '../../../layouts/repository/repository-item-navigation-entry.view'
import { RepositoryNavLink } from '../../../layouts/repository/repository-navigation-entry.view'
import { RepositoryLink } from '../../../layouts/mini-app/mini-app-resource-navigation.view'
import { parseResourceNumber } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { createFileRoute, notFound } from '@tanstack/react-router'
import { RepositoryDiscussionsPage } from './repository-discussions.page'

export const Route = createFileRoute(
  '/_mini-app/repositories/$ownerId/$repositoryId/discussions/$discussionNumber',
)({
  loader: ({ params }) => {
    const number = parseResourceNumber(params.discussionNumber)
    if (number === undefined) throw notFound()
    return number
  },
  component: RoutePage,
})

function RoutePage() {
  const { ownerId, repositoryId } = Route.useParams()
  const number = Route.useLoaderData()
  return (
    <>
      <RepositoryItemShare section="discussions" number={number} />
      <RepositoryDiscussionsPage
        renderIssue={(nextNumber) => (
          <RepositoryLink section="issues" params={{ ownerId, repositoryId, number: nextNumber }}>
            {m.view_issue_number_full({ number: nextNumber })}
          </RepositoryLink>
        )}
        backLink={
          <RepositoryNavLink
            to="/repositories/$ownerId/$repositoryId/discussions"
            params={{ ownerId, repositoryId }}
          >
            {m.discussion_list()}
          </RepositoryNavLink>
        }
        number={number}
      />
    </>
  )
}
