import { type ReactNode } from 'react'
import { GlobalResources, SavedResourceViews } from '../../features/explore'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import type { GlobalResource, ResourceView } from '../../../contexts/explore/contracts/client'
import { NativeSelect, NativeSelectOption } from '@/shadcn/components/ui/native-select'
import { Button } from '../../../shadcn/components/ui/button'

export function BrowsePage({
  title,
  view,
  renderHit,
  onView,
}: {
  title: string
  view: ResourceView
  renderHit: (hit: GlobalResource) => ReactNode
  onView: (view: ResourceView) => void
}) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, selected } = session
  const ownerId = selected?.kind !== 'Enterprise' ? selected?.id : undefined
  const description = {
    issue: '跨程式庫查閱可存取的 Issue，或切換到指派給你的工作。',
    repository: '查閱各帳戶下你有權存取的程式庫。',
    project: '依所屬帳戶查閱可存取的專案。',
    discussion: '跨程式庫查閱可存取的討論。',
  }[view.kind]
  return (
    <>
      <header className="grid gap-2">
        <h1>{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </header>
      <section
        className="resource-list-toolbar flex flex-wrap items-center gap-2"
        aria-label="篩選資源"
      >
        <Button
          variant={view.ownerId ? 'outline' : 'secondary'}
          aria-pressed={!view.ownerId}
          onClick={() => onView({ ...view, ownerId: undefined })}
        >
          所有帳戶
        </Button>
        {ownerId && (
          <Button
            variant={view.ownerId === ownerId ? 'secondary' : 'outline'}
            aria-pressed={view.ownerId === ownerId}
            onClick={() => onView({ ...view, ownerId })}
          >
            目前帳戶
          </Button>
        )}
        {view.kind === 'issue' && (
          <Button
            variant={view.assigned ? 'secondary' : 'outline'}
            aria-pressed={!!view.assigned}
            onClick={() => onView({ ...view, assigned: view.assigned ? undefined : true })}
          >
            指派給我
          </Button>
        )}
        {(view.kind === 'issue' || view.kind === 'discussion') && (
          <NativeSelect
            aria-label="狀態"
            value={view.state ?? ''}
            onChange={(event) => {
              const value = event.target.value
              onView({ ...view, state: value === 'open' || value === 'closed' ? value : undefined })
            }}
          >
            <NativeSelectOption value="">所有狀態</NativeSelectOption>
            <NativeSelectOption value="open">開啟中</NativeSelectOption>
            <NativeSelectOption value="closed">已關閉</NativeSelectOption>
          </NativeSelect>
        )}
        <SavedResourceViews key={account.id} subject={account.id} view={view} onView={onView} />
      </section>
      <GlobalResources
        key={JSON.stringify([account.id, view])}
        subject={account.id}
        view={view}
        renderHit={renderHit}
      />
    </>
  )
}
