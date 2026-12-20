/** A published fact uses the producer's identifier and occurrence clock. */
export type EventFact<TKind extends string> = Readonly<{
  type: TKind
  id: string
  occurredAt: number
}>

/** Version ordering applies only within the same source stream. */
export type VersionedOccurrence = Pick<EventFact<string>, 'occurredAt'> & { version: number }

/** Detects replays and older facts within an already matched source stream. */
export function isSupersededVersion(current: number, incoming: number) {
  return current >= incoming
}

/** Declares a named consumer for each fact variant without changing its source payload. */
export type EventSubscription<TScope, TFact extends EventFact<string>> =
  TFact extends EventFact<string>
    ? { name: string; type: TFact['type']; handle: (scope: TScope, event: TFact) => unknown }
    : never
