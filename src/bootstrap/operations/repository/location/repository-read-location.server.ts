import { matchesRequiredSubject } from '../../../../core/authorization/authorization-expected-subject.core.ts'
import type { Principal } from '../../../../core/identity/identity-principal.core.ts'
import { readLocation } from '../../../../contexts/collaboration/contracts/repository-application.api.ts'
import type { LocationRequest } from '../../../../contexts/collaboration/contracts/repository-location-read-location.contract.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository-main.server.ts'
import { forecast } from '../../../../infrastructure/integrations/cwa/cwa-forecast.server.ts'
import {
  geocodeSite,
  reverseSite,
} from '../../../../infrastructure/integrations/google-maps/google-maps-geocoding.server.ts'
import { repositoryMap } from '../../../../infrastructure/integrations/google-maps/google-maps-distance-map.server.ts'

/** Bind the session and keep provider calls outside the source transaction. */
export async function readLocationForActor(
  actor: Principal,
  input: LocationRequest,
  signal?: AbortSignal,
) {
  if (!matchesRequiredSubject(actor.subject, input.subject)) return { status: 'forbidden' } as const
  const store = firestoreRepositories(adminFirestore())
  return readLocation(actor.subject, input, {
    sites: store.readSites.bind(store),
    geocode: (address) => geocodeSite(address, signal),
    reverse: (point) => reverseSite(point, signal),
    forecast: (county) => forecast(county, signal),
    map: (a, b) => repositoryMap(a, b, signal),
  })
}
