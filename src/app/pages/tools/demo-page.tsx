import * as m from '@/app/i18n/generated/messages.js'
import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader } from '../../../shadcn/components/ui/card'

/** Links address the same resource pages and authorization boundaries as the product. */
export function DemoPage({
  resources,
}: {
  resources: readonly { label: string; link: ReactNode }[]
}) {
  return (
    <section className="grid gap-4" aria-labelledby="demo-heading">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="demo-heading">{m.demo_resources()}</h1>
      </header>
      {resources.length === 0 ? (
        <p>{m.initialize_playground_emulator()}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {resources.map(({ label, link }) => (
            <li key={label}>
              <Card>
                <CardHeader>
                  <h2 className="font-medium">{label}</h2>
                </CardHeader>
                <CardContent>{link}</CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
