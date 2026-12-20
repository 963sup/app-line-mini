import { isDeepStrictEqual } from 'node:util'
import { FieldPath } from 'firebase-admin/firestore'
import type { Firestore, Transaction } from 'firebase-admin/firestore'
import type {
  InventoryReceipt,
  InventoryStore,
} from '../../../../contexts/operations/contracts/resource-persistence.api.ts'
import {
  isInventoryChange,
  validItem,
} from '../../../../contexts/operations/contracts/resource-persistence.api.ts'
import type {
  InventoryRecord,
  Item,
} from '../../../../contexts/operations/contracts/resource-public.api.ts'
import { sameResourceRef } from '../../../../core/resource/resource-ref.core.ts'
import { stableTupleKey } from '../../firestore/firestore-stable-tuple-key.server.ts'

function requireInventoryKey(id: string) {
  if (!/^[a-f0-9]{64}$/.test(id)) throw new Error('Invalid inventory key')
  return id
}

/** Internal transaction adapter. Bind only after checking current access to the whole inventory. */
export function inventoryStore(
  db: Firestore,
  tx: Transaction,
  scope: Item['scope'],
  generation: number,
): InventoryStore {
  if (!scope.id.trim() || !Number.isSafeInteger(generation) || generation < 0)
    throw new Error('Invalid inventory scope')
  const key = stableTupleKey([scope.kind, scope.id, generation])
  const root = db.collection('physicalInventory').doc(key)
  const items = root.collection('items')
  const receipt = (actor: string, request: string) =>
    root.collection('receipts').doc(stableTupleKey([actor, request]))
  function decodeInventoryItem(id: string, data: unknown) {
    const item = data as Item | undefined
    if (
      !item ||
      item.id !== requireInventoryKey(id) ||
      !sameResourceRef(item.scope, scope) ||
      !validItem(item)
    )
      throw new Error('Invalid inventory item')
    return item
  }
  return {
    scope,
    itemId: (actor, request, index) => stableTupleKey([key, actor, request, index]),
    async get(id) {
      const row = await tx.get(items.doc(requireInventoryKey(id)))
      return row.exists ? decodeInventoryItem(id, row.data()) : undefined
    },
    async prior(actor, intent) {
      const row = await tx.get(receipt(actor, intent.requestId))
      if (!row.exists) return
      const prior = row.data() as InventoryReceipt
      if (
        !Array.isArray(prior.ids) ||
        !prior.ids.length ||
        prior.ids.some((id) => !requireInventoryKey(id))
      )
        throw new Error('Invalid inventory receipt')
      return { ids: prior.ids, matchesIntent: isDeepStrictEqual(prior.intent, intent) }
    },
    commit(actor, result, entries) {
      for (const { item, record } of entries) {
        const ref = items.doc(requireInventoryKey(item.id))
        if (item.version === 1) tx.create(ref, item)
        else tx.update(ref, { balances: item.balances, status: item.status, version: item.version })
        tx.create(ref.collection('records').doc(String(item.version)), record)
      }
      tx.create(receipt(actor, result.intent.requestId), result)
    },
    async list(after) {
      const query = items.orderBy(FieldPath.documentId())
      const page = await tx.get(
        (after === undefined ? query : query.startAfter(requireInventoryKey(after))).limit(51),
      )
      const rows = page.docs.slice(0, 50).map((d) => decodeInventoryItem(d.id, d.data()))
      return { rows, ...(page.size > 50 && { next: rows[49].id }) }
    },
    async history(id, before) {
      if (before !== undefined && (!Number.isSafeInteger(before) || before < 1))
        throw new Error('Invalid history cursor')
      const query = items
        .doc(requireInventoryKey(id))
        .collection('records')
        .orderBy('version', 'desc')
      const page = await tx.get((before === undefined ? query : query.startAfter(before)).limit(50))
      return page.docs.map((d) => {
        const r = d.data() as InventoryRecord
        const action: unknown = d.get('change.action')
        if (
          r.itemId !== id ||
          !Number.isSafeInteger(r.version) ||
          r.version < 1 ||
          String(r.version) !== d.id ||
          !r.actorId ||
          !r.requestId ||
          !Number.isSafeInteger(r.occurredAt) ||
          (action !== 'receive' && !isInventoryChange(action))
        )
          throw new Error('Invalid inventory record')
        return r
      })
    },
  }
}
