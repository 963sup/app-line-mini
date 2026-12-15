/** The query owner defines cursor validation, ordering and the authorized scope. */
export type CursorInput<Cursor> = { cursor?: Cursor }

/** Null indicates the end of this query's traversal, independently of data coverage. */
export type CursorContinuation<Cursor> = { nextCursor: Cursor | null }
