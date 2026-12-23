import * as v from 'valibot'
import {
  isAsciiResourceId,
  isResourceField,
  missingResourceField,
  tryResourceInput,
} from '../../../core/resource/resource-input.core.ts'

export const publicResourceId = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(1500),
  v.check((value) => value.trim().length > 0),
)
export const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)
export const asciiResourceIdSchema = v.custom<string>(isAsciiResourceId)

export function resourceInputSchema<TInput extends object>(parse: (value: unknown) => TInput) {
  const read = tryResourceInput(parse)
  return <const TEntries extends v.ObjectEntries>(entries: TEntries) =>
    v.pipe(
      v.looseObject(entries),
      v.transform((value) => read(value)),
      v.guard((value) => value !== undefined, '無效的操作輸入'),
    )
}

export const utcTimestamp = v.optional(
  v.pipe(
    v.string(),
    v.regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/),
    v.check((value) => {
      const time = Date.parse(value)
      return (
        Number.isFinite(time) &&
        time >= 0 &&
        time < Date.UTC(2100, 0, 1) &&
        new Date(time).toISOString() === value.slice(0, -1) + '.000Z'
      )
    }),
    v.transform(Date.parse),
  ),
)
