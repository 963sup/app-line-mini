import { useContext } from 'react'
import { useRouter } from '@tanstack/react-router'
import { ShareAddress } from '../../features/account/public-address/account-public-address.entry'
import { publicItemLocation } from '../../layouts/mini-app/mini-app-resource-navigation.view'
import { RepositoryNavigation } from '../../layouts/repository/repository-navigation-entry.view'

/** Share the verified numbered route only. The current URL may contain an old name, filters or a private selection. */
export function RepositoryItemShare({
  section,
  number,
}: {
  section: Parameters<typeof publicItemLocation>[2]
  number: number
}) {
  const address = useContext(RepositoryNavigation)
  const router = useRouter()
  if (!address) return null
  const { pathname } = router.buildLocation(
    publicItemLocation(address.username, address.slug, section, number),
  )
  return <ShareAddress key={pathname} pathname={pathname} />
}
