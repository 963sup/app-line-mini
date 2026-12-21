import { createHash } from 'node:crypto'
import * as v from 'valibot'
import type { Firestore } from 'firebase-admin/firestore'
import type { CalendarCache } from '../../../../../contracts/workforce-persistence.api.ts'
import { runFirestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts'

const versionId = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const headSchema = v.object({
  version: versionId,
  refreshedAt: v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(8.64e15)),
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
})
const editionSchema = v.object({
  source: v.literal('google-calendar'),
  calendarId: v.literal('zh-tw.taiwan#holiday@group.v.calendar.google.com'),
  timeZone: v.literal('Asia/Taipei'),
  version: versionId,
  firstDay: v.string(),
  lastDay: v.string(),
  events: v.pipe(
    v.array(
      v.object({
        id: v.string(),
        name: v.string(),
        date: v.string(),
        category: v.picklist(['public-holiday', 'observance']),
      }),
    ),
    v.minLength(1),
  ),
})

export function checkedCalendar(data: unknown, version: string) {
  const edition = v.parse(editionSchema, data)
  const { events } = edition
  if (
    edition.version !== version ||
    edition.firstDay !== events[0].date ||
    edition.lastDay !== events[events.length - 1].date ||
    createHash('sha256').update(JSON.stringify(events)).digest('hex') !== version
  )
    throw new Error('Calendar snapshot integrity failure')
  return edition
}

export function firestoreTaiwanCalendar(db: Firestore): CalendarCache {
  const head = db.collection('holidayCalendars').doc('google-tw')
  const snapshots = head.collection('versions')
  return {
    async current() {
      const doc = await head.get()
      return doc.exists ? v.parse(headSchema, doc.data()) : undefined
    },
    async snapshot(version) {
      const doc = await snapshots.doc(v.parse(versionId, version)).get()
      return doc.exists ? checkedCalendar(doc.data(), version) : undefined
    },
    async publish(revision, edition, refreshedAt) {
      const value = checkedCalendar(edition, edition.version)
      const ref = snapshots.doc(value.version)
      return runFirestoreTransaction(db, async (tx) => {
        const doc = await tx.get(head)
        const current = doc.exists ? v.parse(headSchema, doc.data()) : undefined
        // A competing publisher won. Never move the pointer back to a late response.
        if (current && current.revision !== revision) return current.version
        if (!current && revision !== 0) throw new Error('Calendar pointer disappeared')
        const prior = await tx.get(ref)
        if (prior.exists) checkedCalendar(prior.data(), value.version)
        else tx.create(ref, value)
        tx.set(
          head,
          v.parse(headSchema, { version: value.version, revision: revision + 1, refreshedAt }),
        )
        return value.version
      })
    },
  }
}
