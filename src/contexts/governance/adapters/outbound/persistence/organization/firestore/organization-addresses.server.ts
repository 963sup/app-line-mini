import type { TransactionScope } from '../../../../../../../core/transaction/transaction-scope.core.ts'
import {
  namespaceEntry,
  parseSlug,
  parseUsername,
  slugTarget,
} from '../../../../../contracts/organization-persistence.api.ts'
import {
  resourceRefKey,
  sameResourceRef,
} from '../../../../../../../core/resource/resource-ref.core.ts'
import { usernameTarget } from '../../../../../contracts/organization-public.api.ts'
import type {
  ChildScope,
  UsernameTarget,
} from '../../../../../contracts/organization-persistence.api.ts'
import { firestoreTransaction } from '../../../../../../../infrastructure/integrations/firebase-admin/firestore/firebase-admin-transaction-scope.server.ts'
import { stableTupleKey } from '../../../../../../../infrastructure/persistence/firestore/firestore-stable-tuple-key.server.ts'

/** One read-only snapshot. Read distinct current records and their reverse bindings, never alias history. */
export function firestoreAddresses(scope: TransactionScope) {
  const { db, transaction } = firestoreTransaction(scope)
  const slugs = db.collection('accountSlugs')
  const ref = (key: string, kind: 'binding' | 'current') => slugs.doc(stableTupleKey([kind, key]))
  const account = ({ kind, id }: UsernameTarget) =>
    db.collection(kind === 'User' ? 'users' : 'accounts').doc(id)
  const isValidAddressVersion = (v: unknown) =>
    typeof v === 'number' && Number.isSafeInteger(v) && v > 0
  return {
    async accounts(subject: string, owners: Array<UsernameTarget>) {
      const viewer = account({ kind: 'User', id: subject })
      const refs = new Map([[viewer.path, viewer]])
      for (const owner of owners) {
        const doc = account(owner)
        refs.set(doc.path, doc)
      }
      const includeViewer = owners.some((o) => o.kind === 'User' && o.id === subject)
      const snapshots = await transaction.getAll(...refs.values(), {
        fieldMask: ['displayName', 'username', 'members', 'directOwners'],
      })
      const names = new Map<
        string,
        { name: string; displayName?: string; members: Array<string> }
      >()
      if (!snapshots[0]?.exists) return names
      const rows = snapshots.flatMap((doc, i) => {
        if (i === 0 && !includeViewer) return []
        const current = doc.get('username'),
          members = doc.get('members')
        if (
          !current ||
          !isValidAddressVersion(current.version) ||
          typeof current.name !== 'string' ||
          parseUsername(current.name) !== current.name
        )
          return []
        const org = doc.ref.parent.id === 'accounts'
        if (org && (!Array.isArray(members) || !Array.isArray(doc.get('directOwners')))) return []
        return [
          {
            owner: { kind: org ? ('Organization' as const) : ('User' as const), id: doc.id },
            name: current.name as string,
            displayName:
              !org && typeof doc.get('displayName') === 'string'
                ? String(doc.get('displayName')).trim()
                : undefined,
            members: org ? (members as Array<string>) : [],
          },
        ]
      })
      if (!rows.length) return names
      const bindings = await transaction.getAll(
        ...[...new Set(rows.map((r) => r.name))].map((name) =>
          db.collection('accountUsernames').doc(name),
        ),
      )
      const byName = new Map(bindings.map((d) => [d.id, usernameTarget(d.data())]))
      for (const { owner, name, members, displayName } of rows) {
        const bound = byName.get(name)
        if (bound && sameResourceRef(owner, bound))
          names.set(resourceRefKey(owner), { name, members, displayName })
      }
      return names
    },
    async children(rows: Array<{ scope: ChildScope; id: string; generation: string }>) {
      const names = new Map<string, string>()
      const distinct = new Map(rows.map((row) => [slugTarget(row.scope, row).id, row]))
      if (!distinct.size) return names
      const keys = [...distinct.keys()]
      const docs = await transaction.getAll(...keys.map((key) => ref(key, 'current')))
      const entries = docs.flatMap((doc, i) => {
        const current = doc.data(),
          key = keys[i],
          row = distinct.get(key)!
        if (
          !current ||
          !isValidAddressVersion(current.version) ||
          typeof current.name !== 'string' ||
          parseSlug(current.name) !== current.name
        )
          return []
        const entry = namespaceEntry(row.scope, current.name)
        return entry ? [{ key, row, entry }] : []
      })
      if (!entries.length) return names
      const bindings = await transaction.getAll(
        ...[...new Set(entries.map((r) => r.entry.key))].map((key) => ref(key, 'binding')),
      )
      const byId = new Map(bindings.map((d) => [d.id, d.data()]))
      for (const { key, row, entry } of entries) {
        const bound = byId.get(ref(entry.key, 'binding').id)
        if (bound?.id === row.id && bound.generation === row.generation) names.set(key, entry.name)
      }
      return names
    },
  }
}
