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

export function menuDefinition(columns: number, actions: Array<messagingApi.Action>) {
  return {
    size: { width: size.width, height: Math.ceil(actions.length / columns) * 843 },
    selected: true,
    name: actions.length === 1 ? (actions[0].label ?? '功能選單') : '功能選單',
    chatBarText: '開啟選單',
    areas: actions.map((action, index) => ({ bounds: bounds(index, columns), action })),
  } satisfies messagingApi.RichMenuRequest
}

export const actionKinds = ['message', 'uri', 'alias'] as const

function isTile(input: unknown): input is Tile {
  if (!input || typeof input !== 'object') return false
  const tile = input as Partial<Tile>
  return (
    typeof tile.title === 'string' &&
    typeof tile.icon === 'string' &&
    typeof tile.color === 'string' &&
    /^#[0-9a-f]{6}$/i.test(tile.color) &&
    tile.kind !== undefined &&
    actionKinds.includes(tile.kind) &&
    typeof tile.value === 'string'
  )
}

export function isGrid(input: unknown): input is Array<Tile> {
  return Array.isArray(input) && input.length === 6 && input.every(isTile)
}

type Panel = {
  tile: Pick<Tile, 'title' | 'icon' | 'color'>
  bounds: { x: number; y: number; width: number; height: number }
  action?: messagingApi.Action
}

/** A single page's visual panels and LINE hit areas are compiled together. */
export type CompiledMenu = {
  definition: ReturnType<typeof menuDefinition>
  panels: ReadonlyArray<Panel>
}

/** Shared body-action contract; alias topology and switch data belong to the layout. */
function tileAction(
  tile: Tile,
  location: string,
  aliases?: ReadonlySet<string>,
): messagingApi.Action {
  if (!isTile(tile)) throw new Error('請檢查' + location + '的名稱、圖示及動作內容')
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
  )
    throw new Error('請檢查' + location + '的名稱、圖示及動作內容')
  if (tile.kind === 'message') return { type: 'message', label, text: value }
  if (tile.kind === 'uri') return { type: 'uri', label, uri: value }
  if (aliases && !aliases.has(value)) throw new Error('未知的 Rich Menu Alias：' + location)
  return richMenuSwitch(label, value, (aliases ? 'tab=' : 'alias=') + value)
}

/** Compile a six-tile source; the same bounds feed both artwork and LINE definition. */
export function compileGrid(tiles: ReadonlyArray<Tile>): CompiledMenu {
  if (!isGrid(tiles)) throw new Error('版型需要六個功能格')
  const definition = menuDefinition(
    3,
    tiles.map((tile, index) => tileAction(tile, '第 ' + (index + 1) + ' 格')),
  )
  const panels = definition.areas.map(({ bounds: area, action }, index) => ({
    tile: tiles[index],
    bounds: area,
    action,
  }))
  return { definition, panels }
}

export function gridMenu(tiles: ReadonlyArray<Tile>) {
  return compileGrid(tiles).definition
}

export type Page = { alias: string; title: string; sections: ReadonlyArray<Tile> }

const { width, height } = size
const footerHeight = 320
export const defaultMenuAlias = 'workspace-menu-daily'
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
        ['專案', 'projects', '/browse/projects'],
        ['排程', 'leave', '/calendar'],
        ['知識', 'knowledge', '/browse/repositories?destination=wiki'],
      ],
    },
    {
      alias: 'daily',
      title: '日常',
      items: [
        ['簽到', 'checkin', '/quick/participation?action=check-in'],
        ['移動', 'movement', '/quick/participation?action=movement'],
        ['簽退', 'checkout', '/quick/participation?action=check-out'],
        ['待辦', 'tasks', '/tasks'],
        ['休息', 'break', '/quick/participation?action=break'],
        ['通報', 'issues', '/quick/report'],
      ],
    },
    {
      alias: 'requests',
      title: '服務',
      items: [
        ['請假', 'leave', '/quick/participation?action=leave'],
        ['審批', 'approval', '/quick/participation?action=review'],
        ['補卡', 'correction', '/quick/participation?action=correction'],
        ['費用', 'expense', '/finance/applications'],
        ['預約', 'booking', '/quick/appointment'],
        ['公告', 'announcement', '/feed'],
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
  const aliases = new Set(pages.map(({ alias }) => alias))
  if (
    !pages.length ||
    pages.length > 3 ||
    aliases.size !== pages.length ||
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
  return pages.map((page) => {
    const tabHeight = 320
    const bodyHeight = height - tabHeight - footerHeight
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
      const action = tileAction(tile, page.title + '第 ' + (i + 1) + ' 格', aliases)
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
    const panels = [
      ...tabs,
      ...sections,
      panel(
        app.label,
        'phone',
        { x: 0, y: height - footerHeight, width, height: footerHeight },
        accent,
        app,
      ),
    ]
    return {
      alias: page.alias,
      panels,
      definition: {
        name: page.alias,
        size: { width, height },
        selected: true,
        chatBarText: '開啟選單',
        areas: panels.flatMap(({ bounds: area, action }) =>
          action ? [{ bounds: area, action }] : [],
        ),
      } satisfies messagingApi.RichMenuRequest,
    }
  })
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

export const guestMenuAlias = 'workspace-menu-guest'

/** Independent onboarding page. Only the registered set participates in tab switching. */
export function guestMenu(appUrl = miniAppUrl()) {
  const tiles: Array<Tile> = [
    { title: '開始註冊', icon: 'checkin', color: accent, kind: 'message', value: '註冊' },
    {
      title: '接受邀請',
      icon: 'tasks',
      color: surface,
      kind: 'uri',
      value: appUrl + '/notifications',
    },
    { title: '使用說明', icon: 'support', color: surface, kind: 'message', value: '選單說明' },
  ]
  const panels = tiles.map((tile, index) => ({
    tile,
    action: tileAction(tile, tile.title),
    bounds: {
      x: index === 2 ? width / 2 : 0,
      y: index === 0 ? 0 : height / 2,
      width: index === 0 ? width : width / 2,
      height: height / 2,
    },
  }))
  return {
    alias: guestMenuAlias,
    panels,
    definition: {
      name: guestMenuAlias,
      size,
      selected: true,
      chatBarText: '開始使用',
      areas: panels.map(({ bounds: area, action }) => ({ bounds: area, action })),
    } satisfies messagingApi.RichMenuRequest,
  }
}
