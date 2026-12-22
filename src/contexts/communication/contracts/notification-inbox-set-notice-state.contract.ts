import * as v from 'valibot'
import type { OperationContract } from '../../../core/operation/operation-contract.core.ts'
import { isNoticeField } from '../domain/notification-inbox-notice-state.vo.ts'
import {
  isResourceField,
  missingResourceField,
} from '../../../core/resource/resource-input.core.ts'

const resourceFieldSchema = v.custom<string>(isResourceField, missingResourceField)
const input = v.pipe(
  v.looseObject({ subject: resourceFieldSchema, field: resourceFieldSchema }),
  v.transform(({ subject, field, threadIds, value }) => {
    if (
      !isNoticeField(field) ||
      typeof value !== 'boolean' ||
      !Array.isArray(threadIds) ||
      !threadIds.length ||
      threadIds.length > 40 ||
      !threadIds.every((id) => typeof id === 'string' && /^[0-9a-f]{64}$/.test(id))
    )
      return undefined
    return { subject, field, value, threadIds: [...new Set<string>(threadIds)] }
  }),
  v.guard((value) => value !== undefined, '無效的操作輸入'),
)

export const setNoticeStateContract = {
  operationId: 'notification.setNoticeState',
  authentication: 'required',
  input,
  output: v.object({ status: v.picklist(['ok', 'not-found', 'forbidden', 'unauthenticated']) }),
} as const satisfies OperationContract
