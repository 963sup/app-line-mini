/** A published fact uses the producer's identifier and occurrence clock. */
export type EventFact<Kind extends string> = { type: Kind; id: string; occurredAt: number }

/** Version ordering applies only within the same source stream. */
export type VersionedOccurrence = Pick<EventFact<string>, 'occurredAt'> & { version: number }

/** Detects replays and older facts within an already matched source stream. */
export function isSupersededVersion(current: number, incoming: number) {
  return current >= incoming
}

/** Declares a named consumer for each fact variant without changing its source payload. */
export type EventSubscription<Scope, Fact extends EventFact<string>> =
  Fact extends EventFact<string>
    ? { name: string; type: Fact['type']; handle(scope: Scope, event: Fact): unknown }
    : never
