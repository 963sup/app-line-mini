import { useQuery } from '@tanstack/react-query'
import { run } from '../../../../routes/functions/account/slugs/slugs.functions'

export { SlugSettings } from './slug-settings'
export function useSlugAddress(
  subject: string,
  collection: 'Repository' | 'Team',
  username: string,
  slug: string,
) {
  return useQuery({
    queryKey: ['account.slug.resolve', subject, collection, username, slug],
    queryFn: ({ signal }) =>
      run({ data: { action: 'resolve', subject, collection, username, slug }, signal }),
    gcTime: 0,
    retry: false,
  })
}
