import * as v from 'valibot'
import { isInputRecord } from '../../../core/operation/operation-record.core.ts'
import { isAccountId, isOwnerAccountId, isTeamId } from './organization-account-selection.schema.ts'

export const governanceScope = {
  accountId: v.custom<string>(isOwnerAccountId),
  expectedVersion: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
}
export const teamChangeOutput = v.union([
  v.object({ status: v.literal('ok'), version: v.number() }),
  v.object({
    status: v.picklist(['invalid', 'forbidden', 'conflict', 'not-found', 'unauthenticated']),
  }),
])

export function ownershipTarget(data: unknown) {
  if (!isInputRecord(data)) throw new Error('無效的操作')
  if (!isOwnerAccountId(data.accountId)) throw new Error('需要帶有帳戶類型的 UUID')
  return { data, accountId: data.accountId }
}

export function versionedUser(data: Record<string, unknown>) {
  const { expectedVersion, userId } = data
  if (!v.is(governanceScope.expectedVersion, expectedVersion) || !isAccountId(userId))
    throw new Error('需要版本及平台使用者 ID')
  return { expectedVersion, userId }
}

export function versionedAccountTarget(value: unknown) {
  const { accountId, data } = ownershipTarget(value)
  const { expectedVersion } = data
  if (!v.is(governanceScope.expectedVersion, expectedVersion)) throw new Error('需要有效的帳戶版本')
  return { accountId, data, expectedVersion }
}

export function teamId(value: unknown): string {
  if (!isTeamId(value)) throw new Error('無效的團隊識別')
  return value
}
