import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import {
  resourceFieldSchema as field,
  parsedResourceInput,
} from '../../../../../core/resource/input.ts'
import { parseSetNoticeStateInput } from './set-notice-state.input.ts'

export const contract = {
  operationId: 'notification.setNoticeState',
  authentication: 'required',
  input: parsedResourceInput({ subject: field, field }, parseSetNoticeStateInput),
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
