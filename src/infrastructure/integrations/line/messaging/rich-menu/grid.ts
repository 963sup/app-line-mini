import { miniAppUrl } from '../../mini-app/url.ts'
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
  actions: Array<messagingApi.Action>,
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

export function isGrid(input: unknown): input is Array<Tile> {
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

export function gridMenu(tiles: Array<Tile>): messagingApi.RichMenuRequest {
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

type Panel = {
  tile: Pick<Tile, 'title' | 'icon' | 'color'>
  bounds: { x: number; y: number; width: number; height: number }
  action?: messagingApi.Action
}
export type Page = { alias: string; title: string; sections: ReadonlyArray<Tile> }

const width = 2500
const compactHeight = 250
const expandedHeight = 1686
const footerHeight = 320
const compactAlias = 'workspace-menu-compact'
const surface = '#ffffff'
const accent = '#dcefe6'

/** Resource-scoped features enter through authorized discovery before a resource is chosen. */
export function workspaceMenuPages(appUrl = miniAppUrl()): Array<Page> {
  // Keep deployed aliases stable; unsupported business intents never issue writes.
  const groups = [
    {
      alias: 'main',
      title: '業務',
      items: [
        ['進度', 'tasks', '/dashboard'],
        ['問題', 'issues', '/browse/issues'],
        ['討論', 'discussions', '/browse/discussions'],
        ['協作', 'projects', '/browse/projects'],
        ['通報', 'announcement', '/tools/announcements'],
        ['知識', 'knowledge', '/browse/repositories'],
      ],
    },
    {
      alias: 'daily',
      title: '日常',
      items: [
        ['簽到', 'checkin', ''],
        ['休息', 'break', ''],
        ['簽退', 'checkout', ''],
        ['審查', 'review', ''],
        ['移動', 'movement', ''],
        ['排程', 'leave', '/tools/calendar'],
      ],
    },
    {
      alias: 'requests',
      title: '服務',
      items: [
        ['請假', 'leave', ''],
        ['加班', 'activity', ''],
        ['異動', 'correction', ''],
        ['費用', 'expense', '/tools/finance-applications'],
        ['預約', 'booking', ''],
        ['紀錄', 'journal', '/feed'],
      ],
    },
  ]
  return groups.map(({ alias, title, items }) => ({
    alias: 'workspace-menu-' + alias,
    title,
    sections: items.map(([itemTitle, icon, path]): Tile => ({
      title: itemTitle,
      icon,
      color: surface,
      kind: path ? 'uri' : 'message',
      value: path ? appUrl + path : itemTitle + '尚未開放',
    })),
  }))
}

export function nativeMenus(appUrl = miniAppUrl(), pages = workspaceMenuPages(appUrl)) {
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
    inputBounds: Panel['bounds'],
    color: string,
    action?: messagingApi.Action,
  ): Panel {
    return { tile: { title, icon, color }, bounds: inputBounds, action }
  }
  function footer(y: number, height: number, label: string, target: string) {
    return [
      panel(label, 'dashboard', { x: 0, y, width: 1250, height }, accent, switchTo(label, target)),
      panel(app.label, 'phone', { x: 1250, y, width: 1250, height }, accent, app),
    ]
  }
  function menu(alias: string, height: number, panels: Array<Panel>) {
    return {
      alias,
      panels,
      definition: {
        name: alias,
        size: { width, height },
        selected: true,
        chatBarText: '開啟選單',
        areas: panels.flatMap(({ bounds: inputBounds, action }) =>
          action ? [{ bounds: inputBounds, action }] : [],
        ),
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
        const columns = Math.min(3, body.length)
        const rows = Math.ceil(body.length / columns)
        const column = i % columns
        const row = Math.floor(i / columns)
        const x = Math.floor((column * width) / columns)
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
            y: tabHeight + Math.floor((row * bodyHeight) / rows),
            width: Math.floor(((column + 1) * width) / columns) - x,
            height:
              Math.floor(((row + 1) * bodyHeight) / rows) - Math.floor((row * bodyHeight) / rows),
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

export type NativeDraft = { pages: Array<Page>; index: number }

/** Validate untrusted editor drafts before generating LINE definitions or images. */
export function isNativeDraft(input: unknown): input is NativeDraft {
  if (!input || typeof input !== 'object') return false
  const draft = input as { pages: Array<Page | null>; index: number }
  return (
    Array.isArray(draft.pages) &&
    draft.pages.length === 3 &&
    Number.isInteger(draft.index) &&
    draft.index >= 0 &&
    draft.index < 3 &&
    draft.pages.every(
      (page) =>
        page &&
        typeof page.alias === 'string' &&
        typeof page.title === 'string' &&
        /^[\p{Script=Han}]{2}$/u.test(page.title) &&
        isGrid(page.sections) &&
        page.sections.every((tile) => /^[\p{Script=Han}]{2}$/u.test(tile.title)),
    )
  )
}
