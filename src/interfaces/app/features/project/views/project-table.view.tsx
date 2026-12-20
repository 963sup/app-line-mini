import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy } from 'react'
import type { ComponentProps } from 'react'

const Table = lazy(async () => ({
  default: (await import('./project-table-view.view')).ProjectTableView,
}))

/** Both Project table routes load the same renderer only when a table is shown. */
export function ProjectTableView(props: ComponentProps<typeof Table>) {
  return (
    <Suspense fallback={<p role="status">{m.loading_project_items()}</p>}>
      <Table {...props} />
    </Suspense>
  )
}
