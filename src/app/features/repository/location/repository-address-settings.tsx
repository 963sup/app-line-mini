import { useRepository } from '../use-repository'
import * as m from '@/app/i18n/generated/messages.js'
import { coordinates } from '../../../../contexts/repository/contracts/client'
import { Button } from '@/shadcn/components/ui/button'
import { Input } from '@/shadcn/components/ui/input'
import { Checkbox } from '@/shadcn/components/ui/checkbox'
import { useState } from 'react'
import { LocationPicker } from './location-picker'
import { RepositoryEditForm } from '../repository/repository-edit-form'
import type { SettingsTarget } from '../repository/repository-edit-form'

import { useDebouncedValue } from '@tanstack/react-pacer/debouncer'
import {
  browserKey,
  loadMaps,
  searchMapAddress,
} from '../../../../infrastructure/integrations/google-maps/interactive-map.browser'

type Draft = {
  searching?: boolean
  mapOpen?: boolean
  confirmed?: boolean
  address: string
  center: string
  radius: string
  enabled: boolean
  version: number
}

/** Both screens save one versioned location. Each edits only its own fields. */
export function RepositoryAddressSettings({
  target,
  panel,
}: {
  target: SettingsTarget
  panel: 'address' | 'geofence'
}) {
  const { archived, governanceVersion, address = '', addressCenter, addressRadiusMeters } = target
  const [draft, setDraft] = useState<Draft>()
  const mapOpen = !!draft?.mapOpen
  function updateAddressDraft(fields: Partial<Omit<Draft, 'version'>>) {
    setDraft((current) => current && { ...current, ...fields })
  }
  const fence = panel === 'geofence'
  const active = addressRadiusMeters !== undefined
  const savedCenter = addressCenter ?? (coordinates(address) ? address : '')
  const ready = !!address && !!coordinates(savedCenter)
  const label = m.address_field()
  const title = fence ? m.repository_geofence_nav() : label
  const value = draft?.address.trim() ?? address
  const center = draft?.center.trim() ?? savedCenter
  const radius = fence
    ? draft?.enabled
      ? Number(draft.radius)
      : null
    : (addressRadiusMeters ?? null)
  const validRadius = radius === null || (Number.isSafeInteger(radius) && radius > 0)
  const validCenter = !!coordinates(center)
  const reusePoint =
    !fence && !!savedCenter && !!value && value !== address && center === savedCenter
  const invalid = fence
    ? !validRadius || (radius !== null && !ready)
    : (!value && (!address || active)) || (!!value && (active || !!center) && !validCenter)
  const unchanged = fence
    ? radius === (addressRadiusMeters ?? null)
    : value === address && center === savedCenter
  const disabled = unchanged || invalid || (reusePoint && !draft?.confirmed) || (!fence && mapOpen)
  const editLabel = fence
    ? m.fence_edit()
    : address
      ? m.edit_named_field({ label })
      : m.add_named_field({ label })
  return (
    <section className="grid max-w-xl gap-4" aria-label={fence ? title : 'Repository ' + label}>
      <h2 className="text-lg font-semibold">{title}</h2>
      {(!draft || archived || fence) && (
        <div className="grid gap-1 break-words">
          <p>{address || m.not_set()}</p>
          {savedCenter && (
            <p className="text-sm">
              {fence ? m.geofence_center() : m.site_coordinates()} {savedCenter}
            </p>
          )}
          {fence && !ready && <p role="status">{m.geofence_location_instruction()}</p>}
        </div>
      )}
      {!draft || archived ? (
        <>
          {fence && (
            <p role="status">
              {active
                ? [m.geofence_radius(), addressRadiusMeters, m.meters()].join(' ')
                : m.fence_off()}
            </p>
          )}
          <Button
            size="sm"
            variant="outline"
            className="w-fit"
            disabled={archived || (fence && !ready && !active)}
            onClick={() =>
              setDraft({
                address,
                center: savedCenter,
                radius: String(addressRadiusMeters ?? 500),
                enabled: active,
                version: governanceVersion,
              })
            }
          >
            {editLabel}
          </Button>
        </>
      ) : (
        <RepositoryEditForm
          target={target}
          expectedVersion={draft.version}
          edit={{
            action: 'set-address',
            address: value || null,
            addressCenter: value && center ? center : null,
            addressRadiusMeters: radius,
          }}
          disabled={disabled}
          saveLabel={fence ? m.fence_save() : m.save() + label}
          onClose={() => setDraft(undefined)}
        >
          {(pending) => (
            <>
              {fence ? (
                <>
                  <label className="flex items-center gap-2">
                    <Checkbox
                      disabled={pending}
                      checked={draft.enabled}
                      onCheckedChange={(checked) =>
                        updateAddressDraft({ enabled: checked === true, mapOpen: false })
                      }
                    />
                    {m.enable_geofence()}
                  </label>
                  {draft.enabled && (
                    <>
                      <div
                        className="flex flex-wrap gap-2"
                        role="group"
                        aria-label={m.picker_quick_radius()}
                      >
                        {[50, 100, 200, 500].map((meters) => (
                          <Button
                            key={meters}
                            type="button"
                            size="sm"
                            variant={radius === meters ? 'default' : 'outline'}
                            aria-pressed={radius === meters}
                            disabled={pending}
                            onClick={() =>
                              updateAddressDraft({ radius: String(meters), mapOpen: true })
                            }
                          >
                            {meters} {m.meters()}
                          </Button>
                        ))}
                      </div>
                      <label className="grid gap-2">
                        {m.radius_meters()}
                        <Input
                          type="number"
                          min={1}
                          step={1}
                          required
                          value={draft.radius}
                          aria-invalid={!validRadius}
                          disabled={pending}
                          onChange={(event) =>
                            updateAddressDraft({ radius: event.target.value, mapOpen: true })
                          }
                        />
                      </label>
                      {!validRadius && <p role="status">{m.fence_radius_error()}</p>}
                    </>
                  )}
                </>
              ) : (
                <>
                  <label className="grid gap-2">
                    {m.repository()}
                    {label}
                    <Input
                      autoFocus
                      autoComplete="street-address"
                      maxLength={512}
                      value={draft.address}
                      disabled={pending || mapOpen}
                      onChange={(event) => {
                        const currentAddress = event.target.value
                        updateAddressDraft({
                          address: currentAddress,
                          searching: true,
                          confirmed: false,
                          center: coordinates(currentAddress)
                            ? currentAddress.trim()
                            : draft.confirmed || draft.center !== savedCenter
                              ? ''
                              : draft.center,
                        })
                      }}
                    />
                  </label>
                  <AddressSuggestions
                    value={draft.searching && !pending && !mapOpen && !draft.confirmed ? value : ''}
                    choose={(street, point) =>
                      updateAddressDraft({
                        address: street,
                        center: point,
                        confirmed: true,
                        searching: false,
                      })
                    }
                  />
                  <label className="grid gap-2">
                    {m.site_coordinates()}
                    <Input
                      value={draft.center}
                      maxLength={512}
                      placeholder={m.coordinates_example()}
                      disabled={pending || mapOpen}
                      aria-invalid={!!center && !validCenter}
                      onChange={(event) =>
                        updateAddressDraft({
                          searching: false,
                          confirmed: false,
                          center: event.target.value,
                        })
                      }
                    />
                  </label>
                  {center && !validCenter && <p role="status">{m.validation_coordinates()}</p>}
                  {!address && !value && center && <p role="status">{m.site_address_required()}</p>}
                  {reusePoint && (
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={!!draft.confirmed}
                        disabled={pending || mapOpen}
                        onCheckedChange={(checked) =>
                          updateAddressDraft({ confirmed: checked === true })
                        }
                      />
                      {m.site_keep_point()}
                    </label>
                  )}
                  {active ? (
                    <p role="status">{m.fence_active_warning()}</p>
                  ) : (
                    address && <p className="text-sm text-muted-foreground">{m.site_clear()}</p>
                  )}
                </>
              )}
              {(!fence || draft.enabled) && (
                <Button
                  size="sm"
                  type="button"
                  variant="outline"
                  className="w-fit"
                  aria-expanded={mapOpen}
                  disabled={pending || (fence && !validRadius && !mapOpen)}
                  onClick={() => updateAddressDraft({ mapOpen: !mapOpen })}
                >
                  {mapOpen ? m.close_map() : fence ? m.fence_preview() : m.select_map_address()}
                </Button>
              )}
              {mapOpen && (
                <LocationPicker
                  initialAddress={value}
                  initialCenter={
                    validCenter && (!reusePoint || draft.confirmed) ? center : undefined
                  }
                  radiusMeters={validRadius ? (radius ?? undefined) : undefined}
                  onSelect={
                    fence
                      ? undefined
                      : (point) => {
                          updateAddressDraft({
                            mapOpen: false,
                            searching: false,
                            address: !value || coordinates(value) ? point : draft.address,
                            center: point,
                            confirmed: true,
                          })
                        }
                  }
                />
              )}
            </>
          )}
        </RepositoryEditForm>
      )}
    </section>
  )
}

/** A stale SDK response can only update its own query. Selecting a row confirms both fields together. */
function AddressSuggestions({
  value,
  choose,
}: {
  value: string
  choose: (address: string, center: string) => void
}) {
  const [preview, setPreview] = useState('')
  const [term] = useDebouncedValue(value, { wait: 400 })
  const enabled = !!browserKey && term === value && term.length >= 2 && !coordinates(term)
  const result = useRepository().useView('location', {
    queryKey: ['address-suggestions', term],
    enabled,
    queryFn: async () => {
      await loadMaps(browserKey)
      return (await searchMapAddress(term)).slice(0, 5)
    },
  })
  if (!enabled) return null
  if (result.isPending) return <p role="status">{m.loading()}</p>
  if (result.isError) return <p role="status">{m.address_search_failed()}</p>
  if (!result.data.length) return <p role="status">{m.nothing_matches()}</p>
  return (
    <>
      {result.data.length > 1 && (
        <Button
          type="button"
          variant="outline"
          aria-expanded={preview === term}
          onClick={() => setPreview(preview === term ? '' : term)}
        >
          {preview === term ? m.close_map() : m.compare_locations_map()}
        </Button>
      )}
      {preview === term && result.data.length > 1 && (
        <LocationPicker key={term} places={result.data} />
      )}
      <ul aria-label={m.address_suggestions()}>
        {result.data.map(({ label, lat, lng }, index) => {
          const point = lat.toFixed(6) + ', ' + lng.toFixed(6)
          return (
            <li key={label + point}>
              <Button
                type="button"
                variant="ghost"
                className="h-auto w-full justify-start whitespace-normal text-left"
                onClick={() => choose(label, point)}
              >
                {index + 1}. {label} · {point}
              </Button>
            </li>
          )
        })}
      </ul>
    </>
  )
}
