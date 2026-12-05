import { createFileRoute } from '@tanstack/react-router'
export const Route = createFileRoute('/_workspace/projects/$ownerId/$projectNumber/insights')({
  component: Page,
})
function Page() {
  return (
    <section>
      <h2>Insights</h2>
      <p>專案圖表尚未開放。</p>
    </section>
  )
}
