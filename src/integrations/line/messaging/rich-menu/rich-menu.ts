import type { messagingApi } from '@line/bot-sdk'
import { menuDefinition } from './grid.ts'

export function featureMenu(items: { title: string; uri: string }[]): messagingApi.RichMenuRequest {
  if (!items.length || items.length > 20) throw new Error('Rich Menu 需要 1 至 20 個入口')
  return menuDefinition(items.length, items.map(({ title, uri }) => ({ type: 'uri', label: title, uri })))
}
