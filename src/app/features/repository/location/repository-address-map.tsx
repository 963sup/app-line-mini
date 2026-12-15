import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { useEffect, useRef, useState } from 'react'
import { coordinates } from '../../../../contexts/repository/contracts/client'
import {
  browserKey,
  loadMapMarker,
  loadMaps,
  searchMapAddress,
} from '../../../../infrastructure/integrations/google-maps/interactive-map.browser'

/** Without a selection callback the map only previews the saved point and draft radius. */
export function RepositoryAddressMap({
  initialAddress,
  initialCenter,
  radiusMeters,
  onSelect,
}: {
  initialAddress?: string
  initialCenter?: string
  radiusMeters?: number
  onSelect?: (value: string) => void
}) {
  const selectable = !!onSelect
  const container = useRef<HTMLDivElement>(null)
  const preview = useRef<(address: string, radius?: number) => () => void>(undefined)
  const [selected, setSelected] = useState(initialCenter ?? '')
  const [searchNotice, setSearchNotice] = useState('')
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    const element = container.current
    if (!element || !browserKey) return
    let mounted = true
    let pickedOnMap = false
    let listener: { remove: () => void } | undefined

    void loadMaps(browserKey)
      .then(({ Map, Circle }) => {
        if (!mounted) return
        const point = coordinates(initialCenter || initialAddress || '')
        const map = new Map(element, {
          center: point ? { lat: point[0], lng: point[1] } : { lat: 23.7, lng: 120.95 },
          zoom: point ? 16 : 8,
        })
        preview.current = (address, radius) => {
          const currentPoint = coordinates(address)
          if (!currentPoint) return () => {}
          const position = { lat: currentPoint[0], lng: currentPoint[1] }
          const circle =
            radius === undefined
              ? undefined
              : new Circle({
                  map,
                  center: position,
                  radius,
                  clickable: false,
                })
          let active = true
          let marker: { setMap: (map: null) => void } | undefined
          void loadMapMarker()
            .then((library) => {
              if (active && library?.Marker) marker = new library.Marker({ map, position })
            })
            .catch(() => {})
          return () => {
            active = false
            circle?.setMap(null)
            marker?.setMap(null)
          }
        }
        if (selectable)
          listener = map.addListener('click', ({ latLng }) => {
            if (!latLng) return
            pickedOnMap = true
            const { lat, lng } = latLng.toJSON()
            setSelected(lat.toFixed(6) + ', ' + lng.toFixed(6))
            setSearchNotice('')
          })
        if (point && !initialCenter) setSelected(point.join(', '))
        if (!point && initialAddress) {
          void searchMapAddress(initialAddress)
            .then((results) => {
              if (!mounted || pickedOnMap) return
              if (results.length !== 1) {
                setSearchNotice(m.address_ambiguous())
                return
              }
              const position = results[0]
              map.setCenter(position)
              map.setZoom(16)
              setSelected(
                (current) => current || position.lat.toFixed(6) + ', ' + position.lng.toFixed(6),
              )
            })
            .catch(() => {
              if (mounted && !pickedOnMap) setSearchNotice(m.address_search_failed())
            })
        }
        setStatus('ready')
      })
      .catch(() => {
        if (mounted) setStatus('error')
      })

    return () => {
      mounted = false
      listener?.remove()
      preview.current = undefined
      element.replaceChildren()
    }
  }, [initialAddress, initialCenter, selectable])

  useEffect(() => {
    if (status === 'ready') return preview.current?.(selected, radiusMeters)
  }, [radiusMeters, selected, status])

  if (!browserKey || status === 'error')
    return (
      <p role="status">
        {browserKey ? m.google_maps_failed() : m.google_maps_not_configured()}
        {m.can_open()}{' '}
        <a
          className="underline"
          href={
            initialAddress || initialCenter
              ? 'https://www.google.com/maps/search/?api=1&query=' +
                encodeURIComponent(initialCenter || initialAddress || '')
              : 'https://www.google.com/maps'
          }
          target="_blank"
          rel="noreferrer"
        >
          {m.google_maps()}
        </a>{' '}
        {m.find_location()}
      </p>
    )

  return (
    <div className="grid gap-2">
      <p role="status">
        {status === 'loading'
          ? m.loading_map()
          : selected || searchNotice || m.select_map_location()}
      </p>
      <div ref={container} className="h-80 w-full" aria-label={m.google_maps_location()} />
      {onSelect && (
        <Button
          size="sm"
          variant="default"
          type="button"
          className="w-fit"
          disabled={!selected}
          onClick={() => onSelect(selected)}
        >
          {m.use_location()}
        </Button>
      )}
    </div>
  )
}
