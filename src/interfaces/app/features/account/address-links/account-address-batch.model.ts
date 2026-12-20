import { addressBatchLimit } from '../../../../../contexts/governance/contracts/organization-client.api.ts'
import type {
  AddressTarget,
  PublicAddress,
} from '../../../../../contexts/governance/contracts/organization-client.api.ts'

type Pending = {
  target: AddressTarget
  signal: AbortSignal
  resolve: (value: PublicAddress | null) => void
}

/** Coalesce a render turn per actor. Cancellation of one observer must not cancel its neighbours. */
export function addressBatch(
  fetch: (subject: string, targets: Array<AddressTarget>) => Promise<Array<PublicAddress | null>>,
) {
  const pending = new Map<string, Array<Pending>>()
  async function send(subject: string, rows: Array<Pending>) {
    let results: Array<PublicAddress | null> = []
    try {
      results = await fetch(
        subject,
        rows.map((row) => row.target),
      )
    } catch {
      // An optional name lookup never prevents navigation by stable identity.
    }
    rows.forEach(({ signal, resolve }, i) =>
      resolve(!signal.aborted && rows.length === results.length ? (results[i] ?? null) : null),
    )
  }
  function flush(subject: string, rows: Array<Pending>) {
    pending.delete(subject)
    const active = rows.filter((row) => {
      if (!row.signal.aborted) return true
      row.resolve(null)
      return false
    })
    for (let i = 0; i < active.length; i += addressBatchLimit)
      void send(subject, active.slice(i, i + addressBatchLimit))
  }
  return (subject: string, target: AddressTarget, signal: AbortSignal) =>
    new Promise<PublicAddress | null>((resolve) => {
      const rows = pending.get(subject) ?? []
      if (!rows.length) {
        pending.set(subject, rows)
        queueMicrotask(() => flush(subject, rows))
      }
      rows.push({ target, signal, resolve })
    })
}
