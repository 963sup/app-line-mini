/** Editor-only PNG response. This path cannot create or publish a native menu. */
import { nativeMenus } from './rich-menu/grid'
import type { NativeDraft } from './rich-menu/grid'
import { renderRichMenu } from './rich-menu/render.server'
import { miniAppUrl } from '../mini-app/url'

export async function renderRichMenuPng(tiles: NativeDraft) {
  const menu = nativeMenus(miniAppUrl(), tiles.pages).find((_, index) => index === tiles.index)
  if (!menu) throw new Error('無效的 Rich Menu 頁面')
  const { png } = await renderRichMenu(menu)
  return new Response(new Uint8Array(png), {
    headers: { 'content-type': 'image/png', 'cache-control': 'private, no-store' },
  })
}
