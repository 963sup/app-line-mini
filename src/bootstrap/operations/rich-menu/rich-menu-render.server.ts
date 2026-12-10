import { renderMenu } from '../../../infrastructure/integrations/line/messaging/rich-menu/render.server'
import type { Tile } from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'

export async function renderRichMenuPng(tiles: Tile[]) {
  const { png } = await renderMenu(tiles)
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' },
  })
}
