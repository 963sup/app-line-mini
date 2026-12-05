import type { messagingApi } from '@line/bot-sdk'

export function featureMenu(items: { title: string; uri: string }[]): messagingApi.RichMenuRequest {
  if (!items.length || items.length > 20) throw new Error('Rich Menu 需要 1 至 20 個入口')
  const width = 2500
  return {
    size: { width, height: 843 }, selected: true,
    name: items.length === 1 ? items[0].title : '功能選單', chatBarText: '開啟選單',
    areas: items.map(({ title, uri }, i) => {
      const left = Math.floor(i * width / items.length)
      const right = Math.floor((i + 1) * width / items.length)
      return { bounds: { x: left, y: 0, width: right - left, height: 843 },
        action: { type: 'uri', label: title, uri } }
    }),
  }
}
