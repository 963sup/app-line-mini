import { createServerFn } from '@tanstack/react-start'
import { isGrid, type Tile } from '../../integrations/line/messaging/rich-menu/grid'
import { createFileRoute, Link } from '@tanstack/react-router'
import { RichMenuEditor } from '../../integrations/line/messaging/rich-menu/ui'

const renderPng = createServerFn({ method: 'POST' })
  .validator((input: unknown) => {
    if (!isGrid(input)) throw new Error('無效的 Rich Menu 設定')
    return input
  })
  .handler(async ({ data }) => {
    const { renderRichMenuPng } = await import('../../composition/rich-menu-render.server')
    return renderRichMenuPng(data)
  })

async function downloadPng(tiles: Tile[]) {
  const response = await renderPng({ data: tiles })
  if (!response.ok) throw response
  return response.blob()
}

export const Route = createFileRoute('/_workspace/rich-menu')({ component: RichMenuPage })

function RichMenuPage() {
  return (
    <section className="mx-auto grid max-w-5xl gap-4 py-4">
      <Link to="/" className="underline">
        返回側欄
      </Link>
      <RichMenuEditor renderPng={downloadPng} />
    </section>
  )
}
