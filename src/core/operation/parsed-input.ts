import * as v from 'valibot'

/** Retains a source parser's normalization and rejects parser failures at the schema boundary. */
export function parsedOperationInput<const Entries extends v.ObjectEntries, Output>(
  entries: Entries,
  parse: (value: unknown) => Output,
) {
  return v.pipe(
    v.looseObject(entries),
    v.rawTransform(({ dataset, addIssue, NEVER }) => {
      try {
        return parse(dataset.value)
      } catch {
        addIssue({ message: '無效的操作輸入' })
        return NEVER
      }
    }),
  )
}
