import type { ComponentProps } from 'react'
import { BrowseResources } from '../../features/explore'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function ExplorePage({
  renderHit,
}: Pick<ComponentProps<typeof BrowseResources>, 'renderHit'>) {
  const session = useMiniAppContext()
  if (!session) return null

  return (
    <>
      <header className="grid gap-2">
        <h1>Explore</h1>
        <p className="text-muted-foreground">發掘工作區內公開發布的程式庫。</p>
      </header>
      <BrowseResources subject={session.account.id} renderHit={renderHit} />
    </>
  )
}
