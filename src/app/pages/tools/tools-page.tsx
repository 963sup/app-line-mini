import { lazy, Suspense, type ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'

/** Resource groups arrange existing features; operations and authorization stay with their owners. */
export type ToolGroup = {
  context: string
  resources: readonly { name: string; content: ReactNode }[]
}

export function ToolsPage({
  demoLink,
  groups,
}: {
  demoLink?: ReactNode
  groups: readonly ToolGroup[]
}) {
  return (
    <section className="grid gap-5" aria-labelledby="tools-heading">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="tools-heading" className="text-2xl font-semibold">
          業務工具
        </h1>
        {demoLink}
      </header>
      {groups.map(({ context, resources }) => (
        <section key={context} aria-label={context} className="grid gap-2">
          <h2 className="text-lg font-semibold">{context}</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {resources.map(({ name, content }) => (
              <Card key={name} aria-label={name} role="region">
                <CardHeader>
                  <CardTitle>
                    <h3>{name}</h3>
                  </CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2">{content}</CardContent>
              </Card>
            ))}
          </div>
        </section>
      ))}
    </section>
  )
}

const RepositoryBusinessOperations = lazy(() =>
  import('../../workflows/tools').then(({ RepositoryBusinessOperations }) => ({
    default: RepositoryBusinessOperations,
  })),
)

/** Opens actual source operations inside the resource card after the user selects the scope. */
export function RepositoryOperationsPlayground({
  subject,
  owners,
  defaultOwner,
  kind,
}: {
  subject: string
  owners: readonly { id: string; name: string }[]
  defaultOwner: string
  kind: 'event' | 'reminder' | 'announcement' | 'expense'
}) {
  return (
    <details className="rounded-md border p-2">
      <summary className="cursor-pointer">選擇資源並操作</summary>
      <Suspense fallback={<p role="status">載入來源操作…</p>}>
        <RepositoryBusinessOperations
          subject={subject}
          owners={owners}
          defaultOwner={defaultOwner}
          kind={kind}
        />
      </Suspense>
    </details>
  )
}
