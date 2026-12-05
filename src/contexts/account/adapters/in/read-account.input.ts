import { isAccountId } from '../../contracts/workspace-selection.ts'

export function parse(value: unknown): { accountId?: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('需要查詢物件')
  if (!('accountId' in value)) return {}
  if (!isAccountId(value.accountId))
    throw new Error('無效的平台帳號識別')
  return { accountId: value.accountId }
}
