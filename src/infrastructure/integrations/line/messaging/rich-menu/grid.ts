import { richMenuSwitch, validMenuAlias } from '../actions/rich-menu-switch.ts'
import type { messagingApi } from '@line/bot-sdk'

export const size = { width: 2500, height: 1686 }
export type Tile = {
  title: string
  icon: string
  color: string
  kind: 'message' | 'uri' | 'alias'
  value: string
}
export function bounds(index: number, columns = 3) {
  const col = index % columns
  const x = Math.floor((col * size.width) / columns)
  return {
    x,
    y: Math.floor(index / columns) * 843,
    width: Math.floor(((col + 1) * size.width) / columns) - x,
    height: 843,
  }
}

export function menuDefinition(
  columns: number,
  actions: messagingApi.Action[],
): messagingApi.RichMenuRequest {
  return {
    size: { width: size.width, height: Math.ceil(actions.length / columns) * 843 },
    selected: true,
    name: actions.length === 1 ? (actions[0].label ?? '功能選單') : '功能選單',
    chatBarText: '開啟選單',
    areas: actions.map((action, index) => ({ bounds: bounds(index, columns), action })),
  }
}

export const actionKinds = ['message', 'uri', 'alias'] as const

export function isGrid(input: unknown): input is Tile[] {
  return (
    Array.isArray(input) &&
    input.length === 6 &&
    input.every(
      (tile) =>
        tile &&
        typeof tile.title === 'string' &&
        typeof tile.icon === 'string' &&
        typeof tile.color === 'string' &&
        /^#[0-9a-f]{6}$/i.test(tile.color) &&
        actionKinds.includes(tile.kind) &&
        typeof tile.value === 'string',
    )
  )
}

export function gridMenu(tiles: Tile[]): messagingApi.RichMenuRequest {
  if (!isGrid(tiles)) throw new Error('版型需要六個功能格')
  return menuDefinition(
    3,
    tiles.map((tile, index): messagingApi.Action => {
      const label = tile.title.trim()
      const value = tile.value.trim()
      if (
        !label ||
        label.length > 20 ||
        !tile.icon.trim() ||
        tile.icon.length > 24 ||
        !value ||
        (tile.kind === 'message' && value.length > 300) ||
        (tile.kind === 'uri' &&
          (value.length > 1000 || !URL.canParse(value) || new URL(value).protocol !== 'https:')) ||
        (tile.kind === 'alias' && !validMenuAlias(value))
      ) {
        throw new Error('請檢查第 ' + (index + 1) + ' 格的名稱、圖示及動作內容')
      }
      if (tile.kind === 'message') return { type: 'message', label, text: value }
      if (tile.kind === 'uri') return { type: 'uri', label, uri: value }
      return richMenuSwitch(label, value, 'alias=' + value)
    }),
  )
}
