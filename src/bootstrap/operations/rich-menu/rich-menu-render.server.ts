import { nativeMenus } from '../../../infrastructure/integrations/line/messaging/rich-menu/native-menu'
import type { NativeDraft } from '../../../infrastructure/integrations/line/messaging/rich-menu/native-menu'
import { nativeArtwork } from '../../../infrastructure/integrations/line/messaging/rich-menu/artwork'
import {
  renderArtwork,
  renderMenu,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/render.server'
import { miniAppUrl } from '../../../infrastructure/integrations/line/mini-app/url'
import type { Tile } from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'

export async function renderRichMenuPng(tiles: Array<Tile> | NativeDraft) {
  const menu = Array.isArray(tiles)
    ? undefined
    : nativeMenus(miniAppUrl(), tiles.pages)[tiles.index + 1]
  const { png } = menu
    ? await renderArtwork(
        menu.panels.map(({ tile }) => tile),
        nativeArtwork(menu),
        menu.definition.size,
      )
    : await renderMenu(tiles as Array<Tile>)
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' },
  })
}
