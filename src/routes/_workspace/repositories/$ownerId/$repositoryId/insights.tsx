import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/_workspace/repositories/$ownerId/$repositoryId/insights')({
  component: Page,
})

function Page() {
  return (
    <section>
      <h2 className="text-lg font-semibold">Insights</h2>
      <p className="text-muted-foreground">Repository 活動與統計尚未開放。</p>
    </section>
  )
}
