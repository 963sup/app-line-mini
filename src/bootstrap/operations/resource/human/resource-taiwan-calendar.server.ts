import { taiwanEdition } from '../../../../contexts/operations/adapters/outbound/integrations/integrations-taiwan-calendar.server.ts'
import { cachedCalendar } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { fetchTaiwanHolidays } from '../../../../infrastructure/integrations/google-calendar/google-calendar-taiwan.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreTaiwanCalendar } from '../../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-calendar-cache.server.ts'

export function taiwanCalendarSegments(
  observation: { from: number; until: number },
  signal?: AbortSignal,
  version?: string,
) {
  return cachedCalendar(
    observation,
    version,
    firestoreTaiwanCalendar(adminFirestore()),
    () => taiwanEdition(fetchTaiwanHolidays, signal),
    Date.now,
  )
}
