import { Button } from '../../../shadcn/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'
import {
  bounds,
  size,
  type Tile,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'

import { TileArtwork } from '../../../infrastructure/integrations/line/messaging/rich-menu/artwork'

export function RichMenuPreview({
  tiles,
  index,
  select,
}: {
  tiles: Tile[]
  index: number
  select: (index: number) => void
}) {
  return (
    <Card className="min-w-0 self-start">
      <CardHeader>
        <CardTitle>選單預覽</CardTitle>
      </CardHeader>
      <CardContent>
        <div
          className="grid grid-cols-[833fr_833fr_834fr] grid-rows-2 overflow-hidden rounded-md"
          style={{ aspectRatio: size.width + '/' + size.height }}
        >
          {tiles.map((entry, i) => (
            <Button
              type="button"
              key={i}
              aria-pressed={index === i}
              aria-label={`編輯第 ${i + 1} 格：${entry.title}`}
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
      </CardContent>
    </Card>
  )
}
