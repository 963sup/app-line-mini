import type { Schedule } from '../../../../contexts/operations/workforce/contracts/index.ts'
import { readSchedule } from '../../../../contexts/operations/workforce/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreTaiwanCalendar } from '../../../../infrastructure/persistence/workforce/firestore/calendar-cache.server.ts'

export function taiwanSchedule(plan: Schedule) {
  return readSchedule(plan, firestoreTaiwanCalendar(adminFirestore()))
}
