import { accountLookupOperations } from '../account-query-keys.model'
import { useQuery } from '@tanstack/react-query'
import { run } from '../../../../../contexts/governance/adapters/inbound/functions/iam/slugs/slugs.functions'

export { SlugSettings } from './account-slug-settings.view'
export function useSlugAddress(
  subject: string,
  collection: 'Repository' | 'Team' | 'Enterprise' | 'EnterpriseTeam',
  username: string,
  slug: string,
) {
  return useQuery({
    queryKey: [accountLookupOperations.slug, subject, collection, username, slug],
    queryFn: ({ signal }) =>
      run({ data: { action: 'resolve', subject, collection, username, slug }, signal }),
  })
}
