import * as m from '@/interfaces/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { GlobalResources } from '../../widgets/resource-list/resource-list-public.entry'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context.model'
import type {
  GlobalResource,
  ResourceView,
} from '../../../../contexts/governance/contracts/iam-client.api'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'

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
  const { account } = session
  const description = {
    issue: m.browse_issue_description(),
    repository: m.browse_repository_description(),
    project: m.browse_project_description(),
    discussion: m.browse_discussion_description(),
  }[view.kind]
  return (
    <>
      <header className="grid gap-2">
        <h1>{title}</h1>
        <p className="text-muted-foreground">{description}</p>
      </header>
      {(view.kind === 'issue' || view.kind === 'discussion') && (
        <section className="flex flex-wrap items-center gap-3" aria-label={m.filter_status()}>
          <NativeSelect
            aria-label={m.status()}
            value={view.state ?? ''}
            onChange={(event) => {
              const value = event.target.value
              onView({ ...view, state: value === 'open' || value === 'closed' ? value : undefined })
            }}
          >
            <NativeSelectOption value="">{m.all_statuses()}</NativeSelectOption>
            <NativeSelectOption value="open">{m.opening()}</NativeSelectOption>
            <NativeSelectOption value="closed">{m.closed()}</NativeSelectOption>
          </NativeSelect>
          {view.kind === 'issue' && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={view.assigned === true}
                onChange={(event) =>
                  onView({ ...view, assigned: event.currentTarget.checked ? true : undefined })
                }
              />
              {m.assigned_to_me()}
            </label>
          )}
        </section>
      )}
      <GlobalResources
        key={JSON.stringify([account.id, view])}
        subject={account.id}
        view={view}
        renderHit={renderHit}
      />
    </>
  )
}
