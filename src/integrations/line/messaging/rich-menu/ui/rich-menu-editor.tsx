import { useEffect, useRef, useState } from 'react'
import { Button } from '../../../../../shadcn/components/ui/button'
import { Input } from '../../../../../shadcn/components/ui/input'
import {
  bounds,
  gridMenu,
  isGrid,
  size,
  type Tile,
} from '../grid'

import configuredTiles from '../rich-menu.json'

function configuredGrid(): Tile[] {
  if (!isGrid(configuredTiles)) throw new Error('六格選單設定格式錯誤')
  return configuredTiles
}

const storageKey = 'line-rich-menu:grid-v1'

function TileImage({ tile, index }: { tile: Tile; index: number }) {
  const { width, height } = bounds(index)
  const r = parseInt(tile.color.slice(1, 3), 16)
  const g = parseInt(tile.color.slice(3, 5), 16)
  const b = parseInt(tile.color.slice(5), 16)
  const ink = r * 0.299 + g * 0.587 + b * 0.114 > 145 ? '#101820' : '#ffffff'
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', height: '100%' }}
      aria-hidden="true"
    >
      <rect width={width} height={height} fill={tile.color} />
      <g fill={ink} textAnchor="middle" fontFamily="sans-serif">
        <text x="50%" y="48%" fontSize="158">
          {tile.icon}
        </text>
        <text
          x="50%"
          y="69%"
          fontSize={Math.min(82, 720 / Math.max(1, Array.from(tile.title).length))}
        >
          {tile.title}
        </text>
      </g>
    </svg>
  )
}

async function renderPng(grid: HTMLDivElement) {
  const canvas = document.createElement('canvas')
  Object.assign(canvas, size)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('瀏覽器無法建立圖片')
  const images = Array.from(
    grid.querySelectorAll('svg'),
    (svg) => svg.cloneNode(true) as SVGSVGElement,
  )
  for (const [index, copy] of images.entries()) {
    copy.removeAttribute('style')
    const image = new Image()
    image.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(new XMLSerializer().serializeToString(copy))
    await image.decode()
    const area = bounds(index)
    ctx.drawImage(image, area.x, area.y, area.width, area.height)
  }
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!png || png.size > 1024 * 1024) throw new Error('無法匯出 1 MB 以內的 PNG')
  return png
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export function RichMenuEditor() {
  const [tiles, setTiles] = useState(configuredGrid)
  const [index, select] = useState(0)
  const [status, setStatus] = useState('')
  const preview = useRef<HTMLDivElement>(null)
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
          ? await renderPng(preview.current!)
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
    <>
      <h1>Rich Menu 編輯器</h1>
      <div
        ref={preview}
        className="grid grid-cols-3 overflow-hidden rounded-lg"
        style={{ aspectRatio: '2500/1686' }}
      >
        {tiles.map((entry, i) => (
          <Button
            key={i}
            aria-pressed={index === i}
            aria-label={`編輯第 ${i + 1} 格：${entry.title}`}
            onClick={() => select(i)}
            className="relative h-full w-full overflow-hidden rounded-none border-0 p-0 focus-visible:z-10"
            style={{ padding: 0 }}
          >
            <TileImage tile={entry} index={i} />
            {index === i && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-1 rounded-sm border-2 border-white"
              />
            )}
          </Button>
        ))}
      </div>
      <fieldset className="grid gap-3 rounded-lg border p-4">
        <legend>第 {index + 1} 格</legend>
        <label>
          功能名稱
          <Input
            value={tile.title}
            maxLength={20}
            onChange={(e) => edit({ title: e.target.value })}
          />
        </label>
        <label>
          圖示
          <Input value={tile.icon} maxLength={8} onChange={(e) => edit({ icon: e.target.value })} />
        </label>
        <label>
          底色
          <Input
            type="color"
            value={tile.color}
            onChange={(e) => edit({ color: e.target.value })}
          />
        </label>
        <label>
          點擊動作{' '}
          <select
            value={tile.kind}
            onChange={(e) =>
              edit({ kind: e.target.value === 'uri' ? 'uri' : 'message', value: '' })
            }
          >
            <option value="message">傳送訊息</option>
            <option value="uri">開啟網址</option>
          </select>
        </label>
        <label>
          {tile.kind === 'uri' ? 'HTTPS 網址' : '訊息內容'}
          <Input value={tile.value} onChange={(e) => edit({ value: e.target.value })} />
        </label>
      </fieldset>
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
      <p role="status">{status}</p>
    </>
  )
}
