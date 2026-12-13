import * as m from '@/app/i18n/generated/messages.js'
import { toolLabel } from './tool-label'
import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'

/** Resource groups arrange existing features; operations and authorization stay with their owners. */
export type ToolGroup = {
  context: string
  resources: readonly { id?: string; name: string; content: ReactNode }[]
}

export function ToolsCatalog({
  demoLink,
  groups,
}: {
  demoLink?: ReactNode
  groups: readonly ToolGroup[]
}) {
  return (
    <section className="grid gap-5" role="region" aria-labelledby="tools-heading">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="tools-heading">{m.business_tools()}</h1>
        {demoLink}
      </header>
      {groups.map(({ context, resources }) => (
        <section key={context} aria-label={context} className="grid gap-2">
          <h2 className="text-lg font-semibold">{context}</h2>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {resources.map(({ id, name, content }) => (
              <Card key={id ?? name} aria-label={toolLabel(name)} role="region" className="min-w-0">
                <CardHeader>
                  <CardTitle>
                    <h3>{toolLabel(name)}</h3>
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
