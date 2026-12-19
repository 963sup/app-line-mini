import { matchesRequiredSubject } from '../../../../core/authorization/expected-subject.ts'
import type { Principal } from '../../../../core/identity/principal.ts'
import { readLocation } from '../../../../contexts/collaboration/repository/contracts/application.ts'
import type { LocationRequest } from '../../../../contexts/collaboration/repository/contracts/operations/location/read-location.contract.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreRepositories } from '../../../dependencies/repository/firestore/repository.server.ts'
import { forecast } from '../../../../infrastructure/integrations/cwa/forecast.server.ts'
import {
  geocodeSite,
  reverseSite,
} from '../../../../infrastructure/integrations/google-maps/geocoding.server.ts'
import { repositoryMap } from '../../../../infrastructure/integrations/google-maps/distance-map.server.ts'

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
