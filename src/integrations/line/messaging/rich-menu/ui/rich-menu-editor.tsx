import { useEffect, useState } from 'react'
import { Button } from '../../../../../shadcn/components/ui/button'
import { Card, CardContent } from '../../../../../shadcn/components/ui/card'
import { gridMenu, isGrid, type Tile } from '../grid'
import { download } from './export-image'
import { RichMenuPreview } from './rich-menu-preview'
import { RichMenuTileFields } from './rich-menu-tile-fields'

import configuredTiles from '../rich-menu.json'

function configuredGrid(): Tile[] {
  if (!isGrid(configuredTiles)) throw new Error('六格選單設定格式錯誤')
  return configuredTiles
}

const storageKey = 'line-rich-menu:grid-v1'

export function RichMenuEditor({ renderPng }: { renderPng: (tiles: Tile[]) => Promise<Blob> }) {
  const [tiles, setTiles] = useState(configuredGrid)
  const [index, select] = useState(0)
  const [status, setStatus] = useState('')
  const tile = tiles[index]
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) {
        const saved: unknown = JSON.parse(raw)
        if (!isGrid(saved)) throw new Error('本機草稿的選單格式無效')
        setTiles(saved)
      }
    } catch (error) {
      setStatus(String(error))
    }
  }, [])
  function edit(change: Partial<Tile>) {
    setStatus('')
    setTiles((current) =>
      current.map((entry, i) => (i === index ? { ...entry, ...change } : entry)),
    )
  }
  async function exportMenu(format: 'png' | 'json' | 'source') {
    try {
      const definition = gridMenu(tiles)
      const blob =
        format === 'png'
          ? await renderPng(tiles)
          : new Blob([JSON.stringify(format === 'source' ? tiles : definition, null, 2) + '\n'], {
              type: 'application/json',
            })
      download(format === 'source' ? 'rich-menu.json' : 'rich-menu-definition.' + format, blob)
      setStatus('已匯出 ' + format.toUpperCase())
    } catch (error) {
      setStatus(String(error))
    }
  }
  return (
    <div className="grid min-w-0 gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Rich Menu 編輯器</h1>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(16rem,1fr)]">
        <RichMenuPreview tiles={tiles} index={index} select={select} />
        <RichMenuTileFields tile={tile} index={index} edit={edit} />
      </div>
      <Card>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                try {
                  localStorage.setItem(storageKey, JSON.stringify(tiles))
                  setStatus('已儲存本機草稿')
                } catch (error) {
                  setStatus(String(error))
                }
              }}
            >
              儲存本機草稿
            </Button>
            <Button variant="outline" onClick={() => void exportMenu('source')}>
              匯出專案設定
            </Button>
            <Button variant="outline" onClick={() => void exportMenu('png')}>
              匯出 PNG
            </Button>
            <Button variant="outline" onClick={() => void exportMenu('json')}>
              匯出 LINE JSON
            </Button>
          </div>
          <p role="status" className="empty:hidden mt-2 text-muted-foreground">{status}</p>
        </CardContent>
      </Card>
    </div>
  )
}
