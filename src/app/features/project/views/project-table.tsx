import { lazy, Suspense, type ComponentProps } from 'react'

const Table = lazy(async () => ({
  default: (await import('./project-table-view')).ProjectTableView,
}))

/** Both Project table routes load the same renderer only when a table is shown. */
export function ProjectTableView(props: ComponentProps<typeof Table>) {
  return (
    <Suspense fallback={<p role="status">載入專案項目…</p>}>
      <Table {...props} />
    </Suspense>
  )
}
