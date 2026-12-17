/** The query owner defines cursor validation, ordering and the authorized scope. */
export type CursorInput<TCursor> = { cursor?: TCursor }

/** Null indicates the end of this query's traversal, independently of data coverage. */
export type CursorContinuation<TCursor> = { nextCursor: TCursor | null }
