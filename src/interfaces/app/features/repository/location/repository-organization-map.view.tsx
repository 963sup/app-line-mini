import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { Suspense, lazy, useMemo, useState } from 'react'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { readRepositoryList } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/repository/list-repositories.functions'
import { useRepository } from '../repository-use-repository.model'
import { atlasPoints, distance } from './repository-atlas-points.model'
import type { Point } from './repository-atlas-points.model'

const Globe = lazy(() => import('./repository-organization-globe.view'))
const MapView = lazy(() => import('./repository-organization-google-map.view'))

/** Fetch only on demand. Both renderers receive the same current, viewer-scoped projection. */
export function OrganizationMap({
  subject,
  ownerId,
  repositoryId = '',
}: {
  subject: string
  ownerId: string
  repositoryId?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <section className="ui-panel grid min-w-0 gap-3">
      <Button type="button" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
        {m.atlas_title()}
      </Button>
      {open && <AtlasQuery subject={subject} ownerId={ownerId} repositoryId={repositoryId} />}
    </section>
  )
}
function AtlasQuery({
  subject,
  ownerId,
  repositoryId,
}: {
  subject: string
  ownerId: string
  repositoryId: string
}) {
  const { sources, useView } = useRepository()
  const query = useView('location', {
    queryKey: [...sources.list(subject, ownerId), 'organization-map'],
    queryFn: async ({ signal }) => {
      const result = await readRepositoryList({
        data: { subject, ownerId, organizationMap: true },
        signal,
      })
      if (result.status !== 'ok') throw result
      return atlasPoints(result.repositories)
    },
  })
  if (query.isError) return <Button onClick={() => void query.refetch()}>{m.retry()}</Button>
  if (query.isFetching || !query.data) return <p role="status">{m.loading()}</p>
  if (!query.data.length) return <p role="status">{m.site_none()}</p>
  return <Atlas points={query.data} repositoryId={repositoryId} />
}
const caption = (p: Point) => p.name + ' · ' + p.label
function Atlas({ points, repositoryId }: { points: Array<Point>; repositoryId: string }) {
  const [mode, setMode] = useState<'globe' | 'map'>('globe')
  const [text, setText] = useState('')
  const [limit, setLimit] = useState('')
  const [fenced, setFenced] = useState(false)
  const [originKey, setOrigin] = useState('')
  const [gps, setGps] = useState<Point>()
  const [locating, setLocating] = useState(false)
  const [notice, setNotice] = useState('')
  function locate() {
    if (!window.isSecureContext || !('geolocation' in navigator)) {
      setNotice(m.geolocation_unsupported())
      return
    }
    setLocating(true)
    setNotice('')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setGps({
          id: '',
          key: 'device',
          name: m.get_current_location(),
          label: m.approximate_meters({ count: Math.ceil(coords.accuracy) }),
          lat: coords.latitude,
          lng: coords.longitude,
        })
        setOrigin('device')
        setPicked([])
        setLocating(false)
      },
      (error) => {
        setLocating(false)
        setNotice(error.code === 1 ? m.geolocation_permission() : m.geolocation_unavailable())
      },
      { maximumAge: 0, timeout: 10000 },
    )
  }
  const origins = gps ? [...points, gps] : points
  const [picked, setPicked] = useState<Array<string>>([])
  const origin =
    origins.find((p) => p.key === originKey) ??
    points.find((p) => p.id === repositoryId) ??
    points[0]
  const matches = useMemo(() => {
    const needle = text.trim().toLowerCase()
    return points
      .filter(
        (p) =>
          (!fenced || p.radius !== undefined) &&
          caption(p).toLowerCase().includes(needle) &&
          (!limit || distance(origin, p) <= Number(limit)),
      )
      .sort((a, b) => distance(origin, a) - distance(origin, b))
  }, [points, text, limit, fenced, origin])
  const selected = matches.filter((p) => picked.includes(p.key))
  const focus = selected.at(0) ?? matches.at(0)
  const View = mode === 'map' ? MapView : Globe
  const choose = (group: Array<Point>) => setPicked(group.map((p) => p.key))
  return (
    <>
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm">
          {m.atlas_origin()}
          <NativeSelect
            className="max-w-full"
            disabled={locating}
            value={origin.key}
            onChange={(e) => {
              setOrigin(e.target.value)
              setPicked([])
            }}
          >
            {origins.map((p) => (
              <NativeSelectOption key={p.key} value={p.key}>
                {caption(p)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label className="grid gap-1 text-sm">
          {m.atlas_search()}
          <Input
            type="search"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setPicked([])
            }}
          />
        </label>
        <label className="grid gap-1 text-sm">
          {m.atlas_limit()}
          <Input
            type="number"
            min={0}
            step="any"
            value={limit}
            onChange={(e) => {
              setLimit(e.target.value)
              setPicked([])
            }}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={fenced}
            onChange={(e) => {
              setFenced(e.target.checked)
              setPicked([])
            }}
          />
          {m.atlas_fenced()}
        </label>
      </div>
      <Button
        type="button"
        className="w-fit"
        variant="outline"
        onClick={locate}
        disabled={locating}
      >
        {locating ? m.getting_location() : m.get_current_location()}
      </Button>
      {notice && <p role="status">{notice}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" aria-pressed={mode === 'globe'} onClick={() => setMode('globe')}>
          {m.atlas_globe()}
        </Button>
        <Button variant="outline" aria-pressed={mode === 'map'} onClick={() => setMode('map')}>
          {m.google_maps()}
        </Button>
        <span role="status" className="text-sm tabular-nums">
          {m.atlas_counts({ repos: new Set(matches.map((p) => p.id)).size, sites: matches.length })}
        </span>
      </div>
      {focus ? (
        <Suspense fallback={<p>{m.loading()}</p>}>
          <View key={focus.key} points={matches} focus={focus} choose={choose} />
        </Suspense>
      ) : (
        <p>{m.nothing_matches()}</p>
      )}
      <div className="flex items-center justify-between gap-2 text-sm">
        {m.atlas_direct()}
        {selected.length > 0 && (
          <Button size="sm" variant="outline" onClick={() => setPicked([])}>
            {m.atlas_all()}
          </Button>
        )}
      </div>
      <ul className="max-h-72 divide-y overflow-auto">
        {(selected.length ? selected : matches).map((p) => (
          <li key={p.key}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-muted"
              onClick={() => choose([p])}
            >
              <span className="min-w-0 break-words">
                <strong>{p.name}</strong>
                <br />
                {p.label}
                {p.radius !== undefined ? ' · ' + p.radius + ' ' + m.meters() : ''}
              </span>
              <span className="shrink-0 tabular-nums">{distance(origin, p).toFixed(2)} km</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
