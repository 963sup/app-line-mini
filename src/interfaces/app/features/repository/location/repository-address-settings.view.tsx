import { useRepository } from '../repository-use-repository.model'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import {
  coordinates,
  maximumAdditionalSites,
} from '../../../../../contexts/collaboration/contracts/repository-client.api'
import { Button } from '@/interfaces/shadcn/components/ui/button'
import { Input } from '@/interfaces/shadcn/components/ui/input'
import { Checkbox } from '@/interfaces/shadcn/components/ui/checkbox'
import { useState } from 'react'
import { LocationPicker } from './repository-location-picker.view'
import { RepositoryEditForm } from '../repository/repository-edit-form.view'
import type { SettingsTarget } from '../repository/repository-edit-form.view'

import { useDebouncedValue } from '@tanstack/react-pacer/debouncer'
import {
  browserKey,
  loadMaps,
  searchMapAddress,
} from '../../../../../infrastructure/integrations/google-maps/google-maps-interactive-map.browser'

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

type Panel = 'address' | 'geofence'
type Site = NonNullable<SettingsTarget['additionalSites']>[number]

/** The primary location remains the destination for weather and distance. */
export function RepositoryAddressSettings({
  target,
  panel,
}: {
  target: SettingsTarget
  panel: Panel
}) {
  const sites = target.additionalSites ?? []
  const [adding, setAdding] = useState(false)
  const [overview, setOverview] = useState(false)
  const places = [target, ...sites].flatMap((site) => {
    const point = coordinates(site.addressCenter ?? site.address ?? '')
    return point && site.address
      ? [{ lat: point[0], lng: point[1], label: site.address, radius: site.addressRadiusMeters }]
      : []
  })
  return (
    <div className="grid gap-5">
      {places.length > 1 && (
        <div className="grid gap-2">
          <Button
            type="button"
            variant="outline"
            aria-expanded={overview}
            onClick={() => setOverview(!overview)}
          >
            {overview ? m.close_map() : m.all_site_map()}
          </Button>
          {overview && (
            <>
              <LocationPicker places={places} />
              <ol className="list-decimal pl-6">
                {places.map((point, i) => (
                  <li key={i}>
                    {point.label} ·{' '}
                    {point.radius === undefined ? m.fence_off() : point.radius + ' ' + m.meters()}
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}
      <SiteEditor
        key={JSON.stringify([target.subject, target.ownerId, target.repositoryId, panel])}
        panel={panel}
        target={target}
      />
      {sites.map((site, index) => (
        <SiteEditor
          key={JSON.stringify([
            target.subject,
            target.ownerId,
            target.repositoryId,
            panel,
            target.governanceVersion,
            index,
            site,
          ])}
          index={index}
          panel={panel}
          target={target}
        />
      ))}
      {panel === 'address' &&
        target.address &&
        !target.archived &&
        sites.length < maximumAdditionalSites &&
        (adding ? (
          <SiteEditor
            key={JSON.stringify([
              target.subject,
              target.ownerId,
              target.repositoryId,
              target.governanceVersion,
            ])}
            panel={panel}
            target={target}
            index={sites.length}
            finish={() => setAdding(false)}
          />
        ) : (
          <Button type="button" variant="outline" onClick={() => setAdding(true)}>
            {m.add_other_site()}
          </Button>
        ))}
    </div>
  )
}

function SiteEditor({
  target,
  panel,
  index,
  finish,
}: {
  target: SettingsTarget
  panel: Panel
  index?: number
  finish?: () => void
}) {
  const sites = target.additionalSites ?? []
  const primary = index === undefined
  const site = primary ? target : sites.at(index)
  const [removing, setRemoving] = useState(false)

  const { archived, governanceVersion } = target
  const { address = '', addressCenter, addressRadiusMeters } = site ?? {}
  const [draft, setDraft] = useState<Draft | undefined>(
    finish
      ? { address: '', center: '', radius: '500', enabled: false, version: governanceVersion }
      : undefined,
  )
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
  const disabled =
    (!primary && (!value || !validCenter)) ||
    (primary && !value && sites.length > 0) ||
    unchanged ||
    invalid ||
    (reusePoint && !draft?.confirmed) ||
    (!fence && mapOpen)
  const primaryFields = {
    address: target.address ?? null,
    addressCenter:
      target.addressCenter ?? (coordinates(target.address ?? '') ? (target.address ?? null) : null),
    addressRadiusMeters: target.addressRadiusMeters ?? null,
  }
  const replacement: Site = {
    address: value,
    addressCenter: center,
    ...(radius !== null && { addressRadiusMeters: radius }),
  }
  const updated = sites.slice()
  if (index !== undefined) updated[index] = replacement
  const edit = primary
    ? {
        address: value || null,
        addressCenter: value && center ? center : null,
        addressRadiusMeters: radius,
      }
    : { ...primaryFields, additionalSites: updated }
  const editLabel = fence
    ? m.fence_edit()
    : address
      ? m.edit_named_field({ label })
      : m.add_named_field({ label })
  return (
    <section className="grid max-w-xl gap-4" aria-label={fence ? title : 'Repository ' + label}>
      <h2 className="text-lg font-semibold">
        {title} · {primary ? m.main_site() : m.other_site() + ' ' + (index + 1)}
      </h2>
      {primary && sites.length > 0 && !fence && <p>{m.main_site_note()}</p>}
      {!primary &&
        !fence &&
        !archived &&
        !draft &&
        (active ? (
          <p>{m.fence_active_warning()}</p>
        ) : removing ? (
          <RepositoryEditForm
            target={target}
            expectedVersion={governanceVersion}
            edit={{
              action: 'set-address',
              ...primaryFields,
              additionalSites: sites.filter((_, i) => i !== index),
            }}
            disabled={false}
            saveLabel={m.delete()}
            onClose={() => setRemoving(false)}
          >
            {() => (
              <p>
                {m.confirm_remove_site()} {address}
              </p>
            )}
          </RepositoryEditForm>
        ) : (
          <Button type="button" variant="outline" onClick={() => setRemoving(true)}>
            {m.remove()}
          </Button>
        ))}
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
            disabled={removing || archived || (fence && !ready && !active)}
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
            ...edit,
          }}
          disabled={disabled}
          saveLabel={fence ? m.fence_save() : m.save() + label}
          onClose={() => {
            setDraft(undefined)
            finish?.()
          }}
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
                    primary &&
                    !sites.length &&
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
                      : (point, landmark) => {
                          updateAddressDraft({
                            mapOpen: false,
                            searching: false,
                            address:
                              landmark ?? (!value || coordinates(value) ? point : draft.address),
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
