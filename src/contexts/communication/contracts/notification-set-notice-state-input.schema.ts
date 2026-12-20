import { isNoticeField } from '../domain/notification-inbox-notice-state.model.ts'
import { resourceFields } from '../../../core/resource/resource-input.core.ts'

export function parseSetNoticeStateInput(input: unknown) {
  const { subject, field } = resourceFields(input, ['subject', 'field'])
  if (!isNoticeField(field)) throw new Error('無效通知狀態')
  if (!input || typeof input !== 'object' || !('threadIds' in input))
    throw new Error('無效通知操作')
  const ids = input.threadIds
  if (
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 40 ||
    !ids.every((id) => typeof id === 'string' && /^[0-9a-f]{64}$/.test(id)) ||
    !('value' in input) ||
    typeof input.value !== 'boolean'
  )
    throw new Error('無效通知操作')
  return { subject, field, value: input.value, threadIds: [...new Set<string>(ids)] }
}
