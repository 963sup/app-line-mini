import { taiwanEdition } from '../../../../adapters/out/integrations/taiwan-calendar.server.ts'
import { cachedCalendar } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { fetchTaiwanHolidays } from '../../../../infrastructure/integrations/google-calendar/taiwan.server.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreTaiwanCalendar } from '../../../../infrastructure/persistence/workforce/firestore/calendar-cache.server.ts'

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
