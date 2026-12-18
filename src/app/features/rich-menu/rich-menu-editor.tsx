import * as m from '@/app/i18n/generated/messages.js'
import {
  defaultMenuAlias,
  gridMenu,
  isGrid,
  isNativeDraft,
  nativeMenus,
  workspaceMenuPages,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'
import type {
  NativeDraft,
  Tile,
} from '../../../infrastructure/integrations/line/messaging/rich-menu/grid'
import { useEffect, useMemo, useState } from 'react'
import { renderPng } from '../../../routes/functions/rich-menu/render-rich-menu-png.functions'
import { Button } from '../../../shadcn/components/ui/button'
import { Card, CardContent } from '../../../shadcn/components/ui/card'
import { download } from '@/shadcn/lib/download'
import { RichMenuPreview } from './rich-menu-preview'
import { RichMenuTileFields } from './rich-menu-tile-fields'

// Only users with an existing local draft can reopen the retired single-page editor.
const storageKey = 'line-rich-menu:grid-v1'
const nativeStorageKey = 'line-rich-menu:native-v3'

async function downloadPng(tiles: Array<Tile> | NativeDraft) {
  const response = await renderPng({ data: tiles })
  if (!response.ok) throw response
  return response.blob()
}

/** Edits versioned native drafts without changing the published source. */
export function RichMenuEditor() {
  const [tiles, setTiles] = useState<Array<Tile>>([])
  const [native, setNative] = useState(true)
  const [pages, setPages] = useState(() => workspaceMenuPages())
  const [pageIndex, setPageIndex] = useState(() =>
    pages.findIndex((page) => page.alias === defaultMenuAlias),
  )
  const [index, select] = useState(0)
  const [status, setStatus] = useState('')
  const currentTiles = native ? pages[pageIndex].sections : tiles
  const tile = currentTiles[index]
  const nativePreview = useMemo(() => {
    try {
      return { menu: nativeMenus(undefined, pages)[pageIndex], error: '' }
    } catch (error) {
      return { menu: nativeMenus()[pageIndex], error: String(error) }
    }
  }, [pages, pageIndex])
  const nativeMenu = nativePreview.menu
  useEffect(() => {
    try {
      const nativeRaw = localStorage.getItem(nativeStorageKey)
      if (nativeRaw) {
        const saved: unknown = JSON.parse(nativeRaw)
        if (!isNativeDraft(saved)) throw new Error(m.rich_menu_invalid_native_draft())
        nativeMenus(undefined, saved.pages)
        setPages(saved.pages)
      }
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const saved: unknown = JSON.parse(raw)
        if (!isGrid(saved)) throw new Error(m.rich_menu_invalid_draft())
        setTiles(saved)
      }
    } catch (error) {
      setStatus(String(error))
    }
  }, [])
  function edit(change: Partial<Tile>) {
    setStatus('')
    if (native) {
      setPages((current) =>
        current.map((page, i) =>
          i === pageIndex
            ? {
                ...page,
                sections: page.sections.map((entry, j) =>
                  j === index ? { ...entry, ...change } : entry,
                ),
              }
            : page,
        ),
      )
      return
    }
    setTiles((current) =>
      current.map((entry, i) => (i === index ? { ...entry, ...change } : entry)),
    )
  }
  async function exportMenu(format: 'png' | 'json' | 'source') {
    try {
      if (native && nativePreview.error) throw new Error(nativePreview.error)
      const definition = native ? nativeMenu.definition : gridMenu(tiles)
      const source = native ? { pages, index: pageIndex } : tiles
      if (native && !isNativeDraft(source)) throw new Error(m.rich_menu_native_label_constraint())
      const blob =
        format === 'png'
          ? await downloadPng(source)
          : new Blob([JSON.stringify(format === 'source' ? source : definition, null, 2) + '\n'], {
              type: 'application/json',
            })
      download(
        format === 'source'
          ? native
            ? 'rich-menu-native.json'
            : 'rich-menu-legacy.json'
          : 'rich-menu-definition.' + format,
        blob,
      )
      setStatus(m.rich_menu_exported({ format: format.toUpperCase() }))
    } catch (error) {
      setStatus(String(error))
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <h1>{m.rich_menu_editor_en()}</h1>
      {tiles.length > 0 && (
        <div className="flex gap-2">
          <Button
            aria-pressed={native}
            onClick={() => {
              setNative(true)
              select(0)
            }}
          >
            {m.native_menu()}
          </Button>
          <Button
            aria-pressed={!native}
            onClick={() => {
              setNative(false)
              select(0)
            }}
          >
            {m.legacy_menu_draft()}
          </Button>
        </div>
      )}
      {native && nativePreview.error && <p role="alert">{nativePreview.error}</p>}
      {native && (
        <div className="flex gap-2">
          {pages.map((page, i) => (
            <Button
              key={page.alias}
              aria-pressed={pageIndex === i}
              onClick={() => {
                setPageIndex(i)
                select(0)
              }}
            >
              {page.title}
            </Button>
          ))}
        </div>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
        <RichMenuPreview
          tiles={[...currentTiles]}
          index={index}
          select={select}
          menu={native ? nativeMenu : undefined}
        />
        <RichMenuTileFields
          tile={tile}
          index={index}
          edit={edit}
          area={native ? nativeMenu.panels[index + 3].bounds : undefined}
        />
      </div>
      <Card>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                try {
                  localStorage.setItem(
                    native ? nativeStorageKey : storageKey,
                    JSON.stringify(native ? { pages, index: pageIndex } : tiles),
                  )
                  setStatus(m.local_draft_saved())
                } catch (error) {
                  setStatus(String(error))
                }
              }}
            >
              {m.save_local_draft()}
            </Button>
            <Button variant="outline" onClick={() => void exportMenu('source')}>
              {m.export_project_settings()}
            </Button>
            <Button variant="outline" onClick={() => void exportMenu('png')}>
              {m.export_png()}
            </Button>
            <Button variant="outline" onClick={() => void exportMenu('json')}>
              {m.export_line_json()}
            </Button>
          </div>
          <p role="status" className="empty:hidden mt-2 text-muted-foreground">
            {status}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
