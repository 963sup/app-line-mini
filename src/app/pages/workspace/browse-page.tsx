import { useState, type ReactNode } from 'react'
import { GlobalResources, SavedResourceViews } from '../../features/explore'
import { NotificationFeed } from '../../features/notification'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import type { AssignmentNotice } from '../../../contexts/notification/contracts/client'
import type { GlobalResource, ResourceView } from '../../../contexts/explore/contracts/client'
import { Button } from '../../../shadcn/components/ui/button'

export function BrowsePage({
  title,
  view,
  renderHit,
  renderNotice,
  onView,
}: {
  title: string
  view?: ResourceView
  renderHit: (hit: GlobalResource) => ReactNode
  renderNotice: (notice: AssignmentNotice) => ReactNode
  onView: (view: ResourceView) => void
}) {
  const [revision, setRevision] = useState(0)
  const session = useMiniAppContext()
  if (!session) return null
  const { account, selected } = session
  return (
    <div className="grid min-w-0 gap-3">
      <h1>{title}</h1>
      {view ? (
        <>
          <div className="flex flex-wrap gap-2" aria-label="資源範圍">
            <Button
              variant="outline"
              aria-pressed={!view.ownerId}
              onClick={() => onView({ ...view, ownerId: undefined })}
            >
              所有帳戶
            </Button>
            {selected && (
              <Button
                variant="outline"
                aria-pressed={view.ownerId === selected.id}
                onClick={() => onView({ ...view, ownerId: selected.id })}
              >
                目前帳戶
              </Button>
            )}
            {view.kind === 'issue' && (
              <Button
                variant="outline"
                aria-pressed={!!view.assigned}
                onClick={() => onView({ ...view, assigned: view.assigned ? undefined : true })}
              >
                指派給我
              </Button>
            )}
          </div>
          <SavedResourceViews
            key={account.id}
            subject={account.id}
            view={view}
            onView={(saved) => {
              setRevision((current) => current + 1)
              onView(saved)
            }}
          />
          <GlobalResources
            key={JSON.stringify([account.id, view, revision])}
            subject={account.id}
            view={view}
            renderHit={renderHit}
          />
        </>
      ) : (
        <NotificationFeed subject={account.id} renderNotice={renderNotice} />
      )}
    </div>
  )
}
