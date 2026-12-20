import { Link, linkOptions, useRouter } from '@tanstack/react-router'
import { ShareAddress } from '../../../features/account/public-address/account-public-address.entry'

type Address = { username: string } & (
  | { collection?: never; slug?: never }
  | { collection: 'Repository' | 'Team'; slug: string }
)

/** Only render committed names. The link and the LINE message use the same typed route. */
export function PublicAddress({ username, collection, slug }: Address) {
  const router = useRouter()
  const search = { workspace: undefined, team: undefined }
  const options =
    collection === 'Team'
      ? linkOptions({ to: '/orgs/$username/teams/$slug', params: { username, slug }, search })
      : collection === 'Repository'
        ? linkOptions({ to: '/$username/$slug', params: { username, slug }, search })
        : linkOptions({ to: '/$username', params: { username }, search })
  const { pathname } = router.buildLocation(options)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link {...options}>{pathname}</Link>
      <ShareAddress key={pathname} pathname={pathname} />
    </div>
  )
}
