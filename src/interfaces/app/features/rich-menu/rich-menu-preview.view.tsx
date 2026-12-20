import type {
  Tile,
  nativeMenus,
} from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '../../../shadcn/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'
import {
  bounds,
  size,
} from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-grid.protocol'

import {
  PanelArtwork,
  TileArtwork,
} from '../../../../infrastructure/integrations/line/messaging/rich-menu/line-artwork.protocol'

export function RichMenuPreview({
  tiles,
  index,
  select,
  menu,
}: {
  menu?: ReturnType<typeof nativeMenus>[number]
  tiles: Array<Tile>
  index: number
  select: (index: number) => void
}) {
  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <CardTitle>{m.menu_preview()}</CardTitle>
      </CardHeader>
      <CardContent>
        {menu ? (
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
        ) : (
          <div
            className="grid grid-cols-[833fr_833fr_834fr] grid-rows-2 overflow-hidden rounded-md"
            style={{ aspectRatio: size.width + '/' + size.height }}
          >
            {tiles.map((entry, i) => (
              <Button
                type="button"
                key={i}
                aria-pressed={index === i}
                aria-label={m.edit_tile_named({ index: i + 1, title: entry.title })}
                onClick={() => select(i)}
                className="relative h-full min-h-0 w-full overflow-hidden rounded-none border-0 p-0 focus-visible:z-10"
                style={{ padding: 0 }}
              >
                <svg
                  viewBox={`0 0 ${bounds(i).width} ${bounds(i).height}`}
                  className="size-full"
                  aria-hidden="true"
                >
                  <foreignObject width={bounds(i).width} height={bounds(i).height}>
                    <TileArtwork tile={entry} index={i} />
                  </foreignObject>
                </svg>
                {index === i && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1 rounded-sm border-2 border-white"
                  />
                )}
              </Button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
