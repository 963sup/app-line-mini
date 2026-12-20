import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { useEffect, useRef, useState } from 'react'
import { coordinates } from '../../../../../contexts/collaboration/contracts/repository-client.api'
import {
  browserKey,
  loadMapMarker,
  loadMaps,
  nearbyLandmarks,
  searchMapAddress,
} from '../../../../../infrastructure/integrations/google-maps/google-maps-interactive-map.browser'

import { selectionSequence } from './repository-selection.model'

type Place = { lat: number; lng: number; label: string; radius?: number }
const format = (p: { lat: number; lng: number }) => p.lat.toFixed(6) + ', ' + p.lng.toFixed(6)
const empty: Array<Place> = []

/** Local preview only. The caller explicitly accepts a point before writing its versioned draft. */
export function LocationPicker({
  initialAddress,
  initialCenter,
  radiusMeters,
  onSelect,
  places = empty,
}: {
  initialAddress?: string
  initialCenter?: string
  radiusMeters?: number
  onSelect?: (point: string, landmark?: string) => void
  places?: Array<Place>
}) {
  const [nearby, setNearby] = useState<Array<Place>>(empty)
  const [finding, setFinding] = useState(false)
  const [landmark, setLandmark] = useState<string>()
  function resetSearch() {
    setNearby(empty)
    setFinding(false)
    setLandmark(undefined)
  }
  const selectable = !!onSelect
  const [begin] = useState(selectionSequence)
  const container = useRef<HTMLDivElement>(null)
  const [selected, setSelected] = useState(
    initialCenter || (coordinates(initialAddress || '') ? initialAddress : '') || '',
  )
  const [notice, setNotice] = useState('')
  const [map, setMap] = useState<InstanceType<Awaited<ReturnType<typeof loadMaps>>['Map']>>()
  const [failed, setFailed] = useState(false)
  const [locating, setLocating] = useState(false)
  const camera = useRef<{ lat: number; lng: number } | null>(null)
  useEffect(() => {
    const element = container.current
    let active = true
    const listeners: Array<{ remove: () => void }> = []
    const current = begin()
    if (element && browserKey)
      void loadMaps(browserKey)
        .then(({ Map }) => {
          if (!active) return
          const point = coordinates(initialCenter || initialAddress || '')
          const center = camera.current || (point ? { lat: point[0], lng: point[1] } : places.at(0))
          const view = new Map(element, {
            center: center ?? { lat: 23.7, lng: 120.95 },
            zoom: center ? 16 : 8,
          })
          setMap(view)
          if (places.length) {
            const lats = places.map((p) => p.lat),
              lngs = places.map((p) => p.lng)
            const north = Math.max(...lats),
              south = Math.min(...lats),
              east = Math.max(...lngs),
              west = Math.min(...lngs)
            if (north !== south || east !== west) view.fitBounds({ north, south, east, west }, 48)
          }
          if (!selectable) return
          function pick(position?: { lat: number; lng: number }) {
            if (!position || !active) return
            begin()
            resetSearch()
            setLocating(false)
            setNotice('')
            setSelected(format(position))
          }
          listeners.push(
            view.addListener('click', (e) => pick(e.latLng?.toJSON())),
            view.addListener('dragend', () => pick(view.getCenter()?.toJSON())),
          )
          if (!point && initialAddress && current())
            void searchMapAddress(initialAddress)
              .then((results) => {
                if (!current()) return
                if (results.length !== 1) {
                  setNotice(m.address_ambiguous())
                  return
                }
                view.setCenter(results[0])
                view.setZoom(16)
                setSelected(format(results[0]))
              })
              .catch(() => {
                if (current()) setNotice(m.address_search_failed())
              })
        })
        .catch(() => {
          if (active) setFailed(true)
        })
    return () => {
      active = false
      begin()
      listeners.forEach((l) => l.remove())
      element?.replaceChildren()
    }
  }, [begin, initialAddress, initialCenter, places, selectable])

  useEffect(() => {
    if (!map || !browserKey) return
    let active = true
    const shapes: Array<{ setMap: (map: null) => void }> = []
    const point = coordinates(selected)
    const position = point ? { lat: point[0], lng: point[1] } : undefined
    if (places.some((p) => p.radius !== undefined) || (position && radiusMeters !== undefined))
      void loadMaps(browserKey)
        .then(({ Circle }) => {
          if (!active) return
          for (const place of places)
            if (place.radius !== undefined)
              shapes.push(
                new Circle({
                  map,
                  center: { lat: place.lat, lng: place.lng },
                  radius: place.radius,
                  clickable: false,
                }),
              )
          if (position && radiusMeters !== undefined)
            shapes.push(
              new Circle({ map, center: position, radius: radiusMeters, clickable: false }),
            )
        })
        .catch(() => {
          if (active) setFailed(true)
        })
    void loadMapMarker()
      .then((lib) => {
        if (!active || !lib?.Marker) return
        if (position) shapes.push(new lib.Marker({ map, position }))
        ;(nearby.length ? nearby : places).forEach(({ lat, lng, label }, i) =>
          shapes.push(
            new lib.Marker({ map, position: { lat, lng }, title: label, label: String(i + 1) }),
          ),
        )
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
      shapes.forEach((shape) => shape.setMap(null))
    }
  }, [map, places, radiusMeters, selected, nearby])
  async function findNearby() {
    const point = coordinates(selected)
    if (!point || !map) return
    const current = begin()
    setFinding(true)
    setNearby(empty)
    setNotice(m.loading())
    try {
      const results = await nearbyLandmarks({ lat: point[0], lng: point[1] })
      if (!current()) return
      setNearby(results)
      setNotice(results.length ? '' : m.nothing_matches())
      if (results.length) {
        const lats = [point[0], ...results.map((p) => p.lat)],
          lngs = [point[1], ...results.map((p) => p.lng)]
        map.fitBounds(
          {
            north: Math.max(...lats),
            south: Math.min(...lats),
            east: Math.max(...lngs),
            west: Math.min(...lngs),
          },
          48,
        )
      }
    } catch {
      if (current()) setNotice(m.nearby_failed())
    } finally {
      if (current()) setFinding(false)
    }
  }
  function locate() {
    resetSearch()
    const current = begin()
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      setNotice(
        window.isSecureContext ? m.geolocation_unsupported() : m.geolocation_https_required(),
      )
      return
    }
    setLocating(true)
    setNotice(m.getting_location())
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (!current()) return
        setLocating(false)
        const position = { lat: coords.latitude, lng: coords.longitude }
        if (!coordinates(format(position))) {
          setNotice(m.geolocation_unavailable())
          return
        }
        camera.current = position
        setSelected(format(position))
        setNotice(
          m.location_accuracy() + ' ' + m.approximate_meters({ count: Math.ceil(coords.accuracy) }),
        )
        map?.setCenter(position)
        map?.setZoom(16)
      },
      (error) => {
        if (!current()) return
        setLocating(false)
        setNotice(
          error.code === 1
            ? m.geolocation_permission()
            : error.code === 3
              ? m.geolocation_timeout()
              : m.geolocation_unavailable(),
        )
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 },
    )
  }
  return (
    <div className="grid min-w-0 gap-2">
      {onSelect && (
        <Button type="button" variant="outline" disabled={locating} onClick={locate}>
          {m.get_current_location()}
        </Button>
      )}
      {!browserKey || failed ? (
        <p role="status">
          {browserKey ? m.google_maps_failed() : m.google_maps_not_configured()}{' '}
          <a
            className="underline"
            href={
              'https://www.google.com/maps/search/?api=1&query=' +
              encodeURIComponent(selected || initialAddress || places.at(0)?.label || '')
            }
            target="_blank"
            rel="noreferrer"
          >
            {m.google_maps()}
          </a>
        </p>
      ) : (
        <>
          {selectable && <p className="text-sm">{m.picker_drag_hint()}</p>}
          {!map && <p role="status">{m.loading_map()}</p>}
          <div className="h-80 w-full" ref={container} aria-label={m.google_maps_location()} />
        </>
      )}
      <p role="status">
        {selected} {notice}
      </p>
      {onSelect && map && !failed && coordinates(selected) && (
        <>
          <Button
            type="button"
            variant="outline"
            disabled={locating || finding}
            onClick={findNearby}
          >
            {m.nearby_landmarks()}
          </Button>
          {nearby.length > 0 && (
            <ol>
              {nearby.map((p, i) => (
                <li key={i}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-auto whitespace-normal text-left"
                    onClick={() => {
                      begin()
                      setSelected(format(p))
                      setLandmark(p.label)
                      setNearby(empty)
                      setNotice(p.label)
                      map.setCenter({ lat: p.lat, lng: p.lng })
                      map.setZoom(16)
                    }}
                  >
                    {i + 1}. {p.label}
                  </Button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
      {onSelect && (
        <Button
          type="button"
          disabled={locating || !coordinates(selected)}
          onClick={() => onSelect(selected, landmark)}
        >
          {m.use_location()}
        </Button>
      )}
    </div>
  )
}
