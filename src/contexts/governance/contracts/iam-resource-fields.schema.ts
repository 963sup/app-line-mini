import * as v from 'valibot'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'

export const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)
