import type { ComponentProps, ReactNode } from 'react'
import { BrowseResources } from '../../features/explore'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { failureText } from '@/app/feedback/failure-text'

export function ExplorePage({
  navigation,
  renderHit,
}: Pick<ComponentProps<typeof BrowseResources>, 'renderHit'> & { navigation: ReactNode }) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, directory, selected } = session
  return (
    <>
      <h1>Explore</h1>
      {navigation}
      {selected ? (
        <BrowseResources subject={account.id} ownerId={selected.id} renderHit={renderHit} />
      ) : directory?.isError ? (
        <p role="alert">{failureText(directory.error)}</p>
      ) : (
        <p role="status">載入帳戶中…</p>
      )}
    </>
  )
}
