import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'

/** The route supplies links so account selection and navigation stay with TanStack Router. */
export function ToolsPage({
  demoLink,
  additional,
  schedule,
  project,
  content,
  conversation,
  finance,
  utilities,
}: {
  demoLink?: ReactNode
  additional: readonly { title: string; links: ReactNode }[]
  schedule: ReactNode
  project: ReactNode
  content: ReactNode
  conversation: ReactNode
  finance: ReactNode
  utilities: ReactNode
}) {
  const groups = [
    { title: '行程與提醒', links: schedule },
    { title: '專案工作', links: project },
    { title: '內容發布', links: content },
    { title: '對話與來源', links: conversation },
    { title: '費用與核銷', links: finance },
    ...additional,
    { title: '輔助工具', links: utilities },
  ]

  return (
    <section className="grid gap-4" aria-labelledby="tools-heading">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 id="tools-heading" className="text-2xl font-semibold">
          業務工具
        </h1>
        {demoLink}
      </header>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {groups.map(({ title, links }) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>
                <h2>{title}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <nav aria-label={title} className="flex flex-wrap gap-2">
                {links}
              </nav>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
