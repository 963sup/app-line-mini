import type { Schedule } from '../../../../contexts/resource/contracts/index.ts'
import { readSchedule } from '../../../../contexts/resource/contracts/application.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firestore.server.ts'
import { firestoreTaiwanCalendar } from '../../../../infrastructure/persistence/resource/firestore/calendar-cache.server.ts'

export function taiwanSchedule(plan: Schedule) {
  return readSchedule(plan, firestoreTaiwanCalendar(adminFirestore()))
}
