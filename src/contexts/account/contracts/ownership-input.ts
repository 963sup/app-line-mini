import { isOwnerAccountId, isTeamId } from './account-selection.ts'

export function ownershipTarget(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('無效的操作')
  const data = value as Record<string, unknown>
  if (!isOwnerAccountId(data.accountId)) throw new Error('需要帶有帳戶類型的 UUID')
  return { data, accountId: data.accountId }
}

export function versionedUser(data: Record<string, unknown>) {
  const { expectedVersion, userId } = data
  if (
    typeof expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1 ||
    typeof userId !== 'string' ||
    !userId.trim() ||
    userId.length > 512
  )
    throw new Error('需要版本及平台使用者 ID')
  return { expectedVersion, userId }
}

export function versionedAccountTarget(value: unknown) {
  const { accountId, data } = ownershipTarget(value)
  const { expectedVersion } = data
  if (
    typeof expectedVersion !== 'number' ||
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  )
    throw new Error('需要有效的帳戶版本')
  return { accountId, data, expectedVersion }
}

export function teamId(value: unknown): string {
  if (!isTeamId(value)) throw new Error('無效的團隊識別')
  return value
}
