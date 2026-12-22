import * as v from 'valibot'
import {
  isAsciiResourceId,
  isResourceField,
  missingResourceField,
  tryResourceInput,
} from '../../../core/resource/resource-input.core.ts'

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
