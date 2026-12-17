import {
  compileGrid,
  nativeMenus,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'
import type {
  NativeDraft,
  Tile,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'
import { renderRichMenu } from '../../../infrastructure/integrations/line/messaging/rich-menu/render.server'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/url'

export async function renderRichMenuPng(tiles: Array<Tile> | NativeDraft) {
  const menu = Array.isArray(tiles)
    ? compileGrid(tiles)
    : nativeMenus(miniAppUrl(), tiles.pages).find((_, index) => index === tiles.index)
  if (!menu) throw new Error('無效的 Rich Menu 頁面')
  const { png } = await renderRichMenu(menu)
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' },
  })
}
