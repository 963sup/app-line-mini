import * as v from 'valibot'
import {
  isResourceField,
  isResourceSegment,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'

export const resourceSegmentSchema = v.custom<string>(isResourceSegment)

/** File references use 64 lowercase hexadecimal characters for both file and revision IDs. */
export const fileDigestSchema = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
/** Require a nonblank resource field without changing its spelling. */
export const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)
