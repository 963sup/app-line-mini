import * as v from 'valibot'
import { resourceFieldSchema as id } from '../../../../../core/resource/input.ts'

export const contract = {
  operationId: 'repository.starList.names',
  authentication: 'required',
  input: v.object({ subject: id }),
  output: v.union([
    v.object({ status: v.literal('ok'), names: v.array(v.string()) }),
    v.object({ status: v.picklist(['forbidden', 'not-found', 'unauthenticated']) }),
  ]),
} as const
