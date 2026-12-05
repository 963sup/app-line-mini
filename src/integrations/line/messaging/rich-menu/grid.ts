import type { messagingApi } from '@line/bot-sdk'

export const size = { width: 2500, height: 1686 }
export type Tile = { title: string; icon: string; color: string; kind: 'message' | 'uri'; value: string }
export function bounds(index: number) {
  const col = index % 3
  const x = Math.floor(col * size.width / 3)
  return { x, y: Math.floor(index / 3) * 843, width: Math.floor((col + 1) * size.width / 3) - x, height: 843 }
}

export function isGrid(input: unknown): input is Tile[] {
  return Array.isArray(input) && input.length === 6 && input.every(tile =>
    tile && typeof tile.title === 'string' && typeof tile.icon === 'string' &&
    typeof tile.color === 'string' && /^#[0-9a-f]{6}$/i.test(tile.color) &&
    (tile.kind === 'message' || tile.kind === 'uri') && typeof tile.value === 'string')
}

export function gridMenu(tiles: Tile[]): messagingApi.RichMenuRequest {
  if (!isGrid(tiles)) throw new Error('版型需要六個功能格')
  return { size, selected: true, name: '功能選單', chatBarText: '開啟選單',
    areas: tiles.map((tile, index) => {
      const label = tile.title.trim()
      const value = tile.value.trim()
      if (!label || label.length > 20 || !tile.icon.trim() || !value ||
        (tile.kind === 'message' ? value.length > 300 : value.length > 1000 || !URL.canParse(value) || new URL(value).protocol !== 'https:')) {
        throw new Error('請檢查第 ' + (index + 1) + ' 格的名稱、圖示及動作內容')
      }
      return { bounds: bounds(index), action: tile.kind === 'message'
        ? { type: 'message', label, text: value } : { type: 'uri', label, uri: value } }
    }) }
}
