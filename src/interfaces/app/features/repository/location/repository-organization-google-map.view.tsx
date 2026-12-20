import { useEffect, useRef, useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  browserKey,
  loadMapMarker,
  loadMaps,
} from '../../../../../infrastructure/integrations/google-maps/google-maps-interactive-map.browser'
import { clusters } from './repository-atlas-points.model'
import type { AtlasProps } from './repository-atlas-points.model'

export default function OrganizationGoogleMap({ points, focus, choose }: AtlasProps) {
  const element = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const callback = useRef(choose)
  useEffect(() => {
    callback.current = choose
  }, [choose])
  useEffect(() => {
    const el = element.current
    if (!browserKey || !el) return
    let active = true
    let cleanup = () => {}
    void loadMaps(browserKey)
      .then(async ({ Map }) => {
        const lib = await loadMapMarker()
        if (!active) return
        if (!lib?.Marker) {
          setFailed(true)
          return
        }
        const Marker = lib.Marker
        const center = { lat: focus.lat, lng: focus.lng }
        const map = new Map(el, { center, zoom: 14 })
        if (points.length > 1 && focus === points[0]) {
          const lat = points.map((p) => p.lat),
            lng = points.map((p) => p.lng)
          map.fitBounds(
            {
              north: Math.max(...lat),
              south: Math.min(...lat),
              east: Math.max(...lng),
              west: Math.min(...lng),
            },
            45,
          )
        }
        let dispose: Array<() => void> = []
        let last = -1
        function draw() {
          const zoom = map.getZoom() ?? 4
          if (last === zoom || !active) return
          last = zoom
          dispose.forEach((clear) => clear())
          dispose = []
          for (const group of clusters(points, Math.pow(2, zoom))) {
            const p = group[0]
            const marker = new Marker({
              map,
              position: { lat: p.lat, lng: p.lng },
              title: p.name + ' · ' + p.label,
              label: group.length > 1 ? String(group.length) : undefined,
            })
            const listener = marker.addListener('click', () => callback.current(group))
            dispose.push(() => {
              listener.remove()
              marker.setMap(null)
            })
          }
        }
        const idle = map.addListener('idle', draw)
        cleanup = () => {
          idle.remove()
          dispose.forEach((clear) => clear())
        }
        draw()
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      cleanup()
      el.replaceChildren()
    }
  }, [points, focus])
  if (!browserKey || failed)
    return (
      <p role="status">{browserKey ? m.google_maps_failed() : m.google_maps_not_configured()}</p>
    )
  return (
    <div ref={element} className="h-96 w-full rounded-xl" aria-label={m.google_maps_location()} />
  )
}
