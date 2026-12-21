import type { CompiledMenu } from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'
import { PanelArtwork } from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-artwork.protocol'

export function RichMenuPreview({
  index,
  select,
  menu,
}: {
  menu: CompiledMenu
  index: number
  select: (index: number) => void
}) {
  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <CardTitle>{m.menu_preview()}</CardTitle>
      </CardHeader>
      <CardContent>
        <svg viewBox="0 0 2500 1686" className="w-full" aria-label={m.native_menu_preview()}>
          {menu.panels.map(({ tile, bounds: itemBounds }, i) => (
            <foreignObject key={i} {...itemBounds}>
              {i >= 3 && i < 9 ? (
                <button
                  type="button"
                  aria-label={m.edit_tile_named({ index: i - 2, title: tile.title })}
                  aria-pressed={index === i - 3}
                  onClick={() => select(i - 3)}
                  style={{ padding: 0, border: 0, display: 'flex', cursor: 'pointer' }}
                >
                  <PanelArtwork tile={tile} width={itemBounds.width} height={itemBounds.height} />
                </button>
              ) : (
                <PanelArtwork tile={tile} width={itemBounds.width} height={itemBounds.height} />
              )}
            </foreignObject>
          ))}
        </svg>
      </CardContent>
    </Card>
  )
}
