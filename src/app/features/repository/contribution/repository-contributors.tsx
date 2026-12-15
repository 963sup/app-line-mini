import { useCollaborationUpdates } from '../use-collaboration-updates'
import { repositoryKeys } from '../query-keys'
import * as m from '@/app/i18n/generated/messages.js'
import { useQuery } from '@tanstack/react-query'
import { readContributors } from '../../../../routes/functions/repository/contribution/read-contributions.functions'
import { failureText } from '@/app/feedback/failure-text'

export function RepositoryContributors({
  subject,
  repositoryId,
  ownerId,
}: {
  subject: string
  repositoryId: string
  ownerId: string
}) {
  const queryKey = repositoryKeys.contributors(subject, ownerId, repositoryId)
  useCollaborationUpdates(subject, repositoryId, queryKey)
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const result = await readContributors({ data: { ownerId, repositoryId }, signal })
      if (result.status !== 'ok') throw result
      return result.contributors
    },
  })
  if (query.isError) return <p role="alert">{failureText(query.error)}</p>
  if (query.isPending) return <p role="status">{m.loading_contributors()}</p>
  if (!query.data.length) return <p>{m.no_issue_contributions()}</p>
  return (
    <section className="grid gap-2">
      <h3 className="font-semibold">{m.insight_issue_contributors()}</h3>
      <ul>
        {query.data.map(({ uid, count }) => (
          <li key={uid}>{m.issue_count_person({ name: uid, count })}</li>
        ))}
      </ul>
    </section>
  )
}
