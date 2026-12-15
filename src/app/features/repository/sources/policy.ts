type Demand = {
  observers: ReadonlyArray<{ getCurrentResult: () => { isEnabled: boolean } }>
  state: { isInvalidated: boolean }
}

/** The joining observer is already attached. Passive observers cannot keep
 * a previous read current when the first active reader returns. */
export const demandPolicy = {
  staleTime: 0,
  gcTime: 0,
  retry: false,
  refetchOnMount: (query: Demand) =>
    query.state.isInvalidated ||
    query.observers.filter((reader) => reader.getCurrentResult().isEnabled).length <= 1,
  refetchOnWindowFocus: 'always',
  refetchOnReconnect: 'always',
  refetchInterval: false,
  placeholderData: undefined,
} as const

type Visible<T> = T extends { isError: true } ? Omit<T, 'data'> & { data: undefined } : T

/** A failed background read may retain a previous data payload in Query.
 * Do not disclose it to views or reuse the old permission flags. */
export function visibleResult<T extends { isError: boolean; data: unknown }>(
  result: T,
): Visible<T> {
  return (result.isError ? { ...result, data: undefined } : result) as Visible<T>
}
