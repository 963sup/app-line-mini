import { parseReadAccountInput as accountInput } from './read-account.input.ts'
import { teamId } from '../../ownership-input.ts'

export function parseListMyAccountsInput(value: unknown) {
  const account = accountInput(value)
  if (!value || typeof value !== 'object' || !('teamId' in value)) return account
  if (!account.accountId) throw new Error('需要團隊所在的帳戶')
  return { ...account, teamId: teamId(value.teamId) }
}
