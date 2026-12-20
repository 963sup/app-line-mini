export type ChatLink = Readonly<{ subject: string; changed: number; bot: string }> &
  (
    | { state: 'closed' }
    | { state: 'issued'; challenge: string; expires: number }
    | { state: 'pending'; confirmation: string; expires: number; chat: string }
    | { state: 'linked'; chat: string; generation: string }
  )

export const pairingLifetime = 300000
export function acceptsObservation(observed: number, now: number, current?: ChatLink) {
  return (
    Number.isSafeInteger(observed) &&
    observed <= now &&
    now - observed < pairingLifetime &&
    (!current || current.changed < observed)
  )
}
