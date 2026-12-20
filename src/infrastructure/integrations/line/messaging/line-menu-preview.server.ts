/** Editor-only PNG response. This path cannot create or publish a native menu. */
import { nativeMenus } from './rich-menu/line-grid.protocol'
import type { NativeDraft } from './rich-menu/line-grid.protocol'
import { renderRichMenu } from './rich-menu/line-render.server'
import { miniAppUrl } from '../mini-app/line-url.protocol'

export async function renderRichMenuPng(tiles: NativeDraft) {
  const menu = nativeMenus(miniAppUrl(), tiles.pages).find((_, index) => index === tiles.index)
  if (!menu) throw new Error('無效的 Rich Menu 頁面')
  const { png } = await renderRichMenu(menu)
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' },
  })
}
