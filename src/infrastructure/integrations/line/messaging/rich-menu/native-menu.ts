import { richMenuSwitch, validMenuAlias } from '../actions/rich-menu-switch.ts'
import type { messagingApi } from '@line/bot-sdk'
import type { Tile } from './grid.ts'

type Panel = {
  tile: Pick<Tile, 'title' | 'icon' | 'color'>
  bounds: { x: number; y: number; width: number; height: number }
  action?: messagingApi.Action
}
type Page = { alias: string; title: string; sections: readonly Tile[] }

const width = 2500
const compactHeight = 250
const expandedHeight = 1686
const footerHeight = 320
const compactAlias = 'workspace-menu-compact'
const surface = '#ffffff'
const accent = '#dcefe6'

function workspaceMenuPages(appUrl: string): Page[] {
  return [
    ['main', '總覽', '查看儀表板', 'dashboard', 'dashboard'],
    ['notifications', '通知', '查看通知', 'notifications', 'leave'],
    ['profile', '帳號', '查看個人資料', 'profile', 'phone'],
  ].map(([alias, title, action, path, icon]) => ({
    alias: 'workspace-menu-' + alias,
    title,
    sections: [{ title: action, icon, color: surface, kind: 'uri', value: appUrl + '/' + path }],
  }))
}

export function nativeMenus(appUrl: string, pages = workspaceMenuPages(appUrl)) {
  if (!URL.canParse(appUrl) || new URL(appUrl).protocol !== 'https:')
    throw new Error('需要 HTTPS MINI App 網址')
  const aliases = new Set([compactAlias, ...pages.map(({ alias }) => alias)])
  if (
    !pages.length ||
    pages.length > 3 ||
    aliases.size !== pages.length + 1 ||
    [...aliases].some((alias) => !validMenuAlias(alias))
  )
    throw new Error('無效的 LINE Rich Menu Alias 或頁數')
  const switchTo = (label: string, alias: string) => richMenuSwitch(label, alias, 'tab=' + alias)
  const app = { type: 'uri', label: '開啟 MINI App', uri: appUrl } as const
  function panel(
    title: string,
    icon: string,
    bounds: Panel['bounds'],
    color: string,
    action?: messagingApi.Action,
  ): Panel {
    return { tile: { title, icon, color }, bounds, action }
  }
  function footer(y: number, height: number, label: string, target: string) {
    return [
      panel(label, 'dashboard', { x: 0, y, width: 1250, height }, accent, switchTo(label, target)),
      panel(app.label, 'phone', { x: 1250, y, width: 1250, height }, accent, app),
    ]
  }
  function menu(alias: string, height: number, panels: Panel[]) {
    return {
      alias,
      panels,
      definition: {
        name: alias,
        size: { width, height },
        selected: true,
        chatBarText: '開啟選單',
        areas: panels.flatMap(({ bounds, action }) => (action ? [{ bounds, action }] : [])),
      } satisfies messagingApi.RichMenuRequest,
    }
  }
  return [
    menu(compactAlias, compactHeight, footer(0, compactHeight, '展開選單', pages[0].alias)),
    ...pages.map((page) => {
      const tabHeight = 320
      const bodyHeight = expandedHeight - tabHeight - footerHeight
      if (page.sections.length > 12) throw new Error('選單頁的區塊數過多')
      const tabs = pages.map((target, i) => {
        const x = Math.floor((i * width) / pages.length)
        const right = Math.floor(((i + 1) * width) / pages.length)
        return panel(
          target.title,
          '',
          { x, y: 0, width: right - x, height: tabHeight },
          target === page ? accent : surface,
          target === page ? undefined : switchTo(target.title, target.alias),
        )
      })
      const body = page.sections.length
        ? page.sections
        : [
            {
              title: '開啟 MINI App',
              icon: 'phone',
              color: surface,
              kind: 'uri',
              value: appUrl,
            } as const,
          ]
      const sections = body.map((tile, i): Panel => {
        const x = Math.floor((i * width) / body.length)
        const action =
          tile.kind === 'alias'
            ? switchTo(tile.title, tile.value)
            : tile.kind === 'message'
              ? ({ type: 'message', label: tile.title, text: tile.value } as const)
              : ({ type: 'uri', label: tile.title, uri: tile.value } as const)
        if (tile.kind === 'alias' && !aliases.has(tile.value))
          throw new Error('未知的 Rich Menu Alias')
        if (
          tile.kind === 'uri' &&
          (!URL.canParse(tile.value) || new URL(tile.value).protocol !== 'https:')
        )
          throw new Error('Rich Menu 網址必須使用 HTTPS')
        return {
          tile,
          action,
          bounds: {
            x,
            y: tabHeight,
            width: Math.floor(((i + 1) * width) / body.length) - x,
            height: bodyHeight,
          },
        }
      })
      return menu(page.alias, expandedHeight, [
        ...tabs,
        ...sections,
        ...footer(expandedHeight - footerHeight, footerHeight, '收合選單', compactAlias),
      ])
    }),
  ]
}
