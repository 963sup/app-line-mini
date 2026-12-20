import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

export const readStarListsContract = {
  operationId: 'repository.starList.names',
  authentication: 'required',
  input: v.object({ subject: resourceFieldSchema }),
  output: v.union([
    v.object({ status: v.literal('ok'), names: v.array(v.string()) }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
