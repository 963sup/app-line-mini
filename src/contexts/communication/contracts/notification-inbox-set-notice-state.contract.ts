import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import {
  parsedResourceInput,
  resourceFieldSchema,
} from '../../../core/resource/resource-input.core.ts'
import { parseSetNoticeStateInput } from './notification-set-notice-state-input.schema.ts'

export const setNoticeStateContract = {
  operationId: 'notification.setNoticeState',
  authentication: 'required',
  input: parsedResourceInput(
    { subject: resourceFieldSchema, field: resourceFieldSchema },
    parseSetNoticeStateInput,
  ),
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
