import * as v from 'valibot'
import type { OperationContract } from '../../../../../core/operation/contract.ts'
import { parseSetNoticeStateInput } from './set-notice-state.input.ts'

export const contract = {
  operationId: 'notification.setNoticeState',
  authentication: 'required',
  input: v.pipe(v.unknown(), v.transform(parseSetNoticeStateInput)),
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
