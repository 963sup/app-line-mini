import * as m from '@/app/i18n/generated/messages.js'
import { coordinates } from '../../../../infrastructure/integrations/google-maps/coordinates'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { Checkbox } from '@/shadcn/components/ui/checkbox'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { failureText } from '@/app/feedback/failure-text'
import { repositoryKeys } from '../query-keys'
import { RepositoryAddressMap } from './repository-address-map'
import { writeRepository } from './repository-queries'

/** Uses the registry input for address settings without changing source validation. */
export function RepositoryAddressSettings({
  subject,
  ownerId,
  id,
  governanceVersion,
  address,
  addressCenter,
  addressRadiusMeters,
  field = 'address',
  archived,
}: {
  subject: string
  ownerId: string
  id: string
  governanceVersion: number
  field?: 'address' | 'description'
  address?: string
  addressCenter?: string
  addressRadiusMeters?: number
  archived: boolean
}) {
  const label = field === 'address' ? '地址' : '描述'
  const client = useQueryClient()
  const [draft, setDraft] = useState<string>()
  const [expectedVersion, setExpectedVersion] = useState(governanceVersion)
  const [mapOpen, setMapOpen] = useState(false)
  const [fenceEnabled, setFenceEnabled] = useState(false)
  const [radius, setRadius] = useState('')
  const [center, setCenter] = useState('')
  const value = draft?.trim() ?? ''
  const radiusMeters = field === 'address' && fenceEnabled && value ? Number(radius) : null
  const centerValue = radiusMeters === null ? null : center.trim()
  const savedCenter = addressRadiusMeters === undefined ? null : (addressCenter ?? address ?? null)
  const invalidFence =
    radiusMeters !== null &&
    (!Number.isSafeInteger(radiusMeters) || radiusMeters <= 0 || !coordinates(center.trim()))
  const unchanged =
    value === (address ?? '') &&
    radiusMeters === (addressRadiusMeters ?? null) &&
    centerValue === savedCenter
  const change = useMutation({
    mutationFn: (value: string | null) =>
      writeRepository(
        ownerId,
        subject,
        field === 'address'
          ? {
              action: 'set-address',
              id,
              expectedVersion,
              address: value,
              addressCenter: centerValue,
              addressRadiusMeters: radiusMeters,
            }
          : { action: 'set-description', id, description: value, expectedVersion },
      ),
    onError: () => client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: repositoryKeys.list(subject, ownerId) }),
        client.invalidateQueries({ queryKey: repositoryKeys.access(subject, ownerId) }),
      ])
      setDraft(undefined)
      setMapOpen(false)
    },
  })

  return (
    <section className="grid max-w-xl gap-4" aria-label={'Repository ' + label}>
      <h2 className="text-lg font-semibold">{label}</h2>
      {change.isError && <p role="alert">{failureText(change.error)}</p>}
      {draft === undefined || archived ? (
        <div className="grid gap-2">
          <p>{address ?? m.not_set()}</p>
          {field === 'address' && addressRadiusMeters !== undefined && (
            <p className="text-sm text-muted-foreground">
              {m.geofence_radius()} {addressRadiusMeters} {m.meters()}
            </p>
          )}
          <Button
            size="sm"
            variant="outline"
            type="button"
            className="w-fit disabled:opacity-50"
            disabled={archived}
            onClick={() => {
              setExpectedVersion(governanceVersion)
              setDraft(address ?? '')
              setFenceEnabled(addressRadiusMeters !== undefined)
              setRadius(String(addressRadiusMeters ?? 500))
              setCenter(savedCenter ?? '')
            }}
          >
            {address ? m.edit_named_field({ label }) : m.add_named_field({ label })}
          </Button>
        </div>
      ) : (
        <form
          className="grid gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            if (!change.isPending && !mapOpen && !unchanged && !invalidFence)
              change.mutate(value || null)
          }}
        >
          <label className="grid gap-2">
            {m.repository()}
            {label}
            <Input
              autoFocus
              maxLength={512}
              value={draft}
              disabled={change.isPending || mapOpen}
              onChange={(event) => {
                setDraft(event.target.value)
                if (event.target.value.trim() !== value) setCenter('')
              }}
            />
          </label>
          {field === 'address' && (
            <>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={fenceEnabled}
                  disabled={change.isPending}
                  onCheckedChange={(checked) => setFenceEnabled(checked === true)}
                />
                {m.enable_geofence()}
              </label>
              {fenceEnabled && (
                <>
                  <label className="grid gap-2">
                    {m.radius_meters()}
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      value={radius}
                      disabled={change.isPending}
                      onChange={(event) => setRadius(event.target.value)}
                    />
                  </label>
                  <label className="grid gap-2">
                    {m.geofence_center()}
                    <Input
                      value={center}
                      maxLength={512}
                      placeholder={m.coordinates_example()}
                      disabled={change.isPending || mapOpen}
                      onChange={(event) => setCenter(event.target.value)}
                    />
                  </label>
                  {value && !coordinates(center.trim()) && (
                    <p className="text-sm text-muted-foreground">
                      {m.geofence_location_instruction()}
                    </p>
                  )}
                </>
              )}
              <Button
                size="sm"
                type="button"
                variant="outline"
                className="w-fit"
                aria-expanded={mapOpen}
                disabled={change.isPending}
                onClick={() => setMapOpen(!mapOpen)}
              >
                {mapOpen ? m.close_map() : m.select_map_address()}
              </Button>
              {mapOpen && (
                <RepositoryAddressMap
                  initialAddress={value}
                  initialCenter={coordinates(center.trim()) ? center.trim() : undefined}
                  radiusMeters={
                    fenceEnabled && Number.isSafeInteger(Number(radius)) && Number(radius) > 0
                      ? Number(radius)
                      : undefined
                  }
                  onSelect={(value) => {
                    if (!draft.trim()) setDraft(value)
                    setCenter(value)
                    setMapOpen(false)
                  }}
                />
              )}
            </>
          )}
          <p className="text-sm text-muted-foreground">
            {m.clear_by_saving_empty()}
            {label}。
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="default"
              type="submit"
              disabled={mapOpen || change.isPending || unchanged || invalidFence}
            >
              {m.save()}
              {label}
            </Button>
            <Button
              size="sm"
              variant="outline"
              type="button"
              disabled={change.isPending}
              onClick={() => {
                change.reset()
                setDraft(undefined)
                setMapOpen(false)
              }}
            >
              {m.cancel()}
            </Button>
          </div>
        </form>
      )}
    </section>
  )
}
