import type { Schedule } from '../../../../contexts/operations/contracts/workforce-public.api.ts'
import { readSchedule } from '../../../../contexts/operations/contracts/workforce-application.api.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-firestore.server.ts'
import { firestoreTaiwanCalendar } from '../../../../contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-calendar-cache.server.ts'

export function taiwanSchedule(plan: Schedule) {
  return readSchedule(plan, firestoreTaiwanCalendar(adminFirestore()))
}
