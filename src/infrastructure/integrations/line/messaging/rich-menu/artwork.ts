import type { nativeMenus } from './native-menu.ts'
import { createElement as h } from 'react'
import * as dashboard from 'lucide-react/icons/layout-dashboard'
import * as activity from 'lucide-react/icons/clock-3'
import * as leave from 'lucide-react/icons/calendar-days'
import * as projects from 'lucide-react/icons/panels-top-left'
import * as correction from 'lucide-react/icons/clipboard-pen'
import * as phone from 'lucide-react/icons/smartphone'
import * as approval from 'lucide-react/icons/check'
import * as issues from 'lucide-react/icons/circle-dot'
import * as tasks from 'lucide-react/icons/list-todo'
import * as discussions from 'lucide-react/icons/messages-square'
import * as knowledge from 'lucide-react/icons/book-open'
import * as review from 'lucide-react/icons/scan-eye'
import * as checkin from 'lucide-react/icons/log-in'
import * as checkout from 'lucide-react/icons/log-out'
import * as journal from 'lucide-react/icons/notebook-pen'
import * as expense from 'lucide-react/icons/receipt'
import * as purchase from 'lucide-react/icons/shopping-cart'
import * as support from 'lucide-react/icons/life-buoy'
import * as announcement from 'lucide-react/icons/megaphone'
import * as rest from 'lucide-react/icons/coffee'
import * as movement from 'lucide-react/icons/map-pin'
import * as booking from 'lucide-react/icons/calendar-check'
import type { LucideIconData } from 'lucide-react/types'
import { bounds, size } from './grid.ts'
import type { Tile } from './grid.ts'

/** Shared icon registry for editor previews and production PNG rendering. */
export const icons = {
  announcement,
  break: rest,
  movement,
  booking,
  dashboard,
  activity,
  leave,
  projects,
  correction,
  approval,
  phone,
  issues,
  tasks,
  discussions,
  knowledge,
  review,
  checkin,
  checkout,
  journal,
  expense,
  purchase,
  support,
}

export function isMenuIcon(value: string): value is keyof typeof icons {
  return Object.hasOwn(icons, value)
}

export function TileArtwork({ tile, index }: { tile: Tile; index: number }) {
  return h(PanelArtwork, { tile, ...bounds(index) })
}

export function PanelArtwork({
  tile,
  width,
  height,
}: {
  tile: Pick<Tile, 'title' | 'icon' | 'color'>
  width: number
  height: number
}) {
  const r = parseInt(tile.color.slice(1, 3), 16)
  const g = parseInt(tile.color.slice(3, 5), 16)
  const b = parseInt(tile.color.slice(5), 16)
  const color = r * 0.299 + g * 0.587 + b * 0.114 > 145 ? '#101820' : '#ffffff'
  // The icon subpaths export SVG data at runtime. Their declarations only expose the React component.
  const icon = isMenuIcon(tile.icon)
    ? (icons[tile.icon] as (typeof icons)[keyof typeof icons] & { __iconData: LucideIconData })
        .__iconData
    : undefined
  return h(
    'div',
    {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: height <= 320 ? 'row' : 'column',
        border: '2px solid #dbe8e1',
        width,
        height,
        gap: Math.min(54, height / 12),
        backgroundColor: tile.color,
        color,
        fontFamily: 'Noto Sans TC, sans-serif',
      },
    },
    [
      icon
        ? h(
            'svg',
            {
              key: 'icon',
              width: Math.min(158, height / 3),
              height: Math.min(158, height / 3),
              viewBox: '0 0 24 24',
              fill: 'none',
              stroke: color,
              strokeWidth: 1.5,
              strokeLinecap: 'round',
              strokeLinejoin: 'round',
            },
            icon.node.map(([tag, attributes]) => h(tag, attributes)),
          )
        : tile.icon && h('span', { key: 'icon', style: { fontSize: 130 } }, tile.icon),
      h(
        'span',
        {
          key: 'title',
          style: {
            fontSize: Math.min(
              82,
              height / 4,
              (width - 36) / Math.max(1, Array.from(tile.title).length),
            ),
            whiteSpace: 'nowrap',
          },
        },
        tile.title,
      ),
    ],
  )
}

export function menuArtwork(tiles: Array<Tile>) {
  return h(
    'div',
    { style: { display: 'flex', position: 'relative', ...size } },
    tiles.map((tile, index) => {
      const { x, y } = bounds(index)
      return h(
        'div',
        { key: index, style: { display: 'flex', position: 'absolute', left: x, top: y } },
        h(TileArtwork, { tile, index }),
      )
    }),
  )
}

/** The preview, CLI and server renderer share the same absolute panel geometry. */
export function nativeArtwork(menu: ReturnType<typeof nativeMenus>[number]) {
  return h(
    'div',
    { style: { ...menu.definition.size, display: 'flex', position: 'relative' } },
    menu.panels.map(({ tile, bounds: itemBounds }) =>
      h(
        'div',
        {
          key: itemBounds.x + ':' + itemBounds.y,
          style: { display: 'flex', position: 'absolute', left: itemBounds.x, top: itemBounds.y },
        },
        h(PanelArtwork, { tile, width: itemBounds.width, height: itemBounds.height }),
      ),
    ),
  )
}
