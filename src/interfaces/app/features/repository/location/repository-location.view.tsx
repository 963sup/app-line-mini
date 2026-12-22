import { useRepository } from '../repository-use-repository.model'
import { useState } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { NativeSelect, NativeSelectOption } from '@/interfaces/shadcn/components/ui/native-select'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { readRepositoryLocation } from '../../../../../contexts/collaboration/adapters/inbound/functions/repository/location/read-location.functions'
import { useRepositoryList } from '../repository/repository-directory-query.model'

type Scope = { subject: string; ownerId: string; repositoryId: string }

function useLocationResult(scope: Scope, destination?: Omit<Scope, 'subject'>) {
  const { sources, useView } = useRepository()
  return useView('location', {
    queryKey: [
      ...sources.list(scope.subject, scope.ownerId),
      'location',
      scope.repositoryId,
      destination ?? null,
    ],
    queryFn: async ({ signal }) =>
      readRepositoryLocation({ data: { ...scope, destination }, signal }),
  })
}

function LocationFailure({ unlocated, retry }: { unlocated?: boolean; retry: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <p role="status">{unlocated ? m.site_unlocated() : m.site_unavailable()}</p>
      <Button variant="outline" size="sm" onClick={retry}>
        {m.retry()}
      </Button>
    </div>
  )
}

function Forecast({ scope }: { scope: Scope }) {
  const query = useLocationResult(scope)
  const data = query.data
  if (query.isFetching) return <p role="status">{m.querying()}</p>
  if (query.isError || data?.status !== 'forecast')
    return (
      <LocationFailure
        unlocated={data?.status === 'unlocated'}
        retry={() => void query.refetch()}
      />
    )
  return (
    <div
      role="region"
      aria-label={m.weather_forecast_named({ county: data.county })}
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,16rem),1fr))] gap-3"
    >
      <h3 className="col-span-full font-semibold">
        {m.cwa_forecast_named({ county: data.county })}
      </h3>
      {data.periods.map((period) => (
        <article key={period.start} className="ui-panel">
          <p className="text-sm">
            {period.start} ～ {period.end}
          </p>
          <p>
            {period.weather} ·{' '}
            {m.forecast_range({ min: period.min, max: period.max, rain: period.rain })}
          </p>
        </article>
      ))}
    </div>
  )
}

function Distance({ scope, destination }: { scope: Scope; destination: Omit<Scope, 'subject'> }) {
  const query = useLocationResult(scope, destination)
  const [broken, setBroken] = useState(false)
  const data = query.data
  if (query.isFetching) return <p role="status">{m.querying()}</p>
  if (query.isError || data?.status !== 'distance')
    return (
      <LocationFailure
        unlocated={data?.status === 'unlocated'}
        retry={() => void query.refetch()}
      />
    )
  return (
    <div className="grid gap-2">
      <p role="status" className="text-lg font-semibold">
        {m.straight_line_distance()} {data.km.toFixed(2)} {m.kilometers()}
      </p>
      {data.map && !broken ? (
        <img
          src={data.map}
          alt={m.maps_distance_line()}
          className="h-auto w-full max-w-xl rounded-lg"
          onError={() => setBroken(true)}
        />
      ) : (
        <p className="text-sm text-muted-foreground">{m.maps_unavailable()}</p>
      )}
    </div>
  )
}

/** Only full readers reach this page. The directory suggests destinations, the server rechecks both grants. */
export function RepositoryLocation({
  scope,
  owners,
  name,
  address,
  center,
  radius,
}: {
  scope: Scope
  owners: ReadonlyArray<{ id: string; name: string }>
  name: string
  address: string
  center?: string
  radius?: number
}) {
  const [owner, setOwner] = useState(scope.ownerId)
  const [id, setId] = useState('')
  const list = useRepositoryList(scope.subject, owner)
  const options =
    list.data?.repositories.filter(
      (row) => !row.summaryOnly && row.id !== scope.repositoryId && row.address,
    ) ?? []
  const target = options.find((row) => row.id === id)
  return (
    <>
      <section className="ui-panel grid min-w-0 gap-3">
        <h3 className="font-semibold">{m.location_distance()}</h3>
        <div className="grid gap-1 break-words">
          <p>A · {name}</p>
          <p className="text-sm text-muted-foreground">{address}</p>
          {center && center !== address && <p className="text-sm">{center}</p>}
          {radius !== undefined && (
            <p className="text-sm">
              {m.geofence_radius()} {radius} {m.meters()}
            </p>
          )}
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <label className="grid min-w-0 gap-1">
            {m.destination_owner()}
            <NativeSelect
              className="w-full max-w-full"
              value={owner}
              onChange={(e) => {
                setOwner(e.target.value)
                setId('')
              }}
            >
              {!owners.some((o) => o.id === scope.ownerId) && (
                <NativeSelectOption value={scope.ownerId}>
                  {m.site_current_owner()}
                </NativeSelectOption>
              )}
              {owners.map((o) => (
                <NativeSelectOption key={o.id} value={o.id}>
                  {o.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
          <label className="grid min-w-0 gap-1">
            {m.site_destination_repository()}
            <NativeSelect
              className="w-full max-w-full"
              value={target?.id ?? ''}
              disabled={list.isPending || !options.length}
              onChange={(e) => setId(e.target.value)}
            >
              <NativeSelectOption value="">
                {list.isPending ? m.querying() : options.length ? m.site_choose() : m.site_none()}
              </NativeSelectOption>
              {options.map((row) => (
                <NativeSelectOption key={row.id} value={row.id}>
                  {row.name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        </div>
        {list.isError ? (
          <LocationFailure retry={() => void list.refetch()} />
        ) : (
          target && (
            <Distance
              key={JSON.stringify([owner, id, target.address, target.addressCenter])}
              scope={scope}
              destination={{ ownerId: owner, repositoryId: id }}
            />
          )
        )}
      </section>
      <section className="grid gap-2">
        <h3 className="font-semibold">{m.weather()}</h3>
        <Forecast scope={scope} />
      </section>
    </>
  )
}
