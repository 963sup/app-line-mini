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
        <h1 id="demo-heading" className="text-2xl font-semibold">
          Demo 資源
        </h1>
      </header>
      {resources.length === 0 ? (
        <p>請在隔離的 Firebase Emulator 初始化 Playground，再開啟種子指令輸出的網址。</p>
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
