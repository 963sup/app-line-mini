import { geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import atlas from 'world-atlas/land-110m.json'
import { useEffect, useId, useRef, useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { clusters } from './repository-atlas-points.model'
import type { AtlasProps } from './repository-atlas-points.model'

const land = feature(atlas as unknown as Parameters<typeof feature>[0], 'land')
const grid = geoGraticule10()
const clamp = (lat: number) => Math.max(-90, Math.min(90, lat))

/** Rotate an orthographic sphere. Never project a marker from its hidden hemisphere. */
export default function OrganizationGlobe({ points, focus, choose }: AtlasProps) {
  const id = useId()
  const [camera, move] = useState({ lat: focus.lat, lng: focus.lng })
  const [zoom, setZoom] = useState(1)
  const [spin, setSpin] = useState(false)
  const drag = useRef<{ x: number; y: number; lng: number; lat: number } | null>(null)
  useEffect(() => {
    if (!spin) return
    const timer = setInterval(() => move((c) => ({ ...c, lng: (c.lng + 0.35) % 360 })), 65)
    return () => clearInterval(timer)
  }, [spin])
  const projection = geoOrthographic()
    .translate([360, 213])
    .scale(183 * zoom)
    .rotate([-camera.lng, -camera.lat])
    .clipExtent([
      [0, 0],
      [720, 426],
    ])
  const path = geoPath(projection)
  const groups = clusters(
    points.filter((p) => geoDistance([camera.lng, camera.lat], [p.lng, p.lat]) < Math.PI / 2),
    6 * zoom,
  )
  return (
    <div className="overflow-hidden rounded-xl bg-[#061527] text-white">
      <svg
        viewBox="0 0 720 426"
        aria-label={m.atlas_globe()}
        tabIndex={0}
        className="w-full touch-none cursor-grab active:cursor-grabbing"
        onKeyDown={(e) => {
          const delta = 12 / zoom
          if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
          e.preventDefault()
          setSpin(false)
          move({
            lng: camera.lng + (e.key === 'ArrowRight' ? delta : e.key === 'ArrowLeft' ? -delta : 0),
            lat: clamp(
              camera.lat + (e.key === 'ArrowUp' ? delta : e.key === 'ArrowDown' ? -delta : 0),
            ),
          })
        }}
        onPointerDown={(e) => {
          if (e.target instanceof Element && e.target.closest('[data-cluster]')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          setSpin(false)
          drag.current = { x: e.clientX, y: e.clientY, ...camera }
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d) return
          const ratio = 225 / e.currentTarget.getBoundingClientRect().width / zoom
          move({
            lng: d.lng - (e.clientX - d.x) * ratio,
            lat: clamp(d.lat + (e.clientY - d.y) * ratio),
          })
        }}
      >
        <defs>
          <radialGradient id={id + 'sea'} cx="36%" cy="28%" r="75%">
            <stop stopColor="#147793" />
            <stop offset="0.7" stopColor="#0c345e" />
            <stop offset="1" stopColor="#051328" />
          </radialGradient>
          <radialGradient id={id + 'halo'}>
            <stop offset=".76" stopColor="#22d3ee" stopOpacity=".38" />
            <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="360" cy="213" r={224 * zoom} fill={'url(#' + id + 'halo)'} />
        <circle cx="360" cy="213" r={183 * zoom} fill={'url(#' + id + 'sea)'} stroke="#67e8f9" />
        <path d={path(grid) ?? ''} stroke="#a5f3fc" strokeOpacity=".18" fill="none" />
        <path d={path(land) ?? ''} stroke="#5eead4" strokeWidth=".6" fill="#148a84" />
        {groups.map((group) => {
          const p = group[0]
          const pos = projection([p.lng, p.lat])
          if (!pos) return null
          const [x, y] = pos
          const highlight = group.includes(focus)
          return (
            <g
              key={p.key}
              data-cluster={group.length}
              transform={'translate(' + x + ',' + y + ')'}
              className="cursor-pointer"
              onClick={() => {
                setSpin(false)
                choose(group)
                move({ lat: p.lat, lng: p.lng })
                if (group.length > 1) setZoom(Math.min(128, zoom * 2))
              }}
            >
              <title>{p.name + ' · ' + p.label}</title>
              <circle r={24} fill={highlight ? '#fbbf24' : '#22d3ee'} opacity=".25" />
              <circle
                r={group.length > 1 ? 15 : 9}
                fill={highlight ? '#fcd34d' : '#a5f3fc'}
                stroke="white"
                strokeWidth="2"
              />
              {group.length > 1 && (
                <text textAnchor="middle" y="5" fontSize="14" fontWeight="700" fill="#071629">
                  {group.length}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-center gap-2 pb-3">
        <Button
          variant="ghost"
          aria-label={m.atlas_out()}
          disabled={zoom <= 1}
          onClick={() => setZoom(zoom / 2)}
        >
          −
        </Button>
        <span className="tabular-nums">{zoom}×</span>
        <Button
          variant="ghost"
          aria-label={m.atlas_in()}
          disabled={zoom >= 128}
          onClick={() => setZoom(zoom * 2)}
        >
          +
        </Button>
        <Button variant="ghost" aria-pressed={spin} onClick={() => setSpin(!spin)}>
          {spin ? m.atlas_pause() : m.atlas_spin()}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setSpin(false)
            move({ lat: focus.lat, lng: focus.lng })
            setZoom(1)
          }}
        >
          {m.atlas_reset()}
        </Button>
      </div>
    </div>
  )
}
