import { permitsOwnerAction } from '../ownership/ownership.ts'
import type { OwnershipFacts } from '../ownership/ownership.ts'
import type { GovernedAccount } from './governed-account.ts'
import { governedAccountKind } from './governance-namespace.ts'

/** The account namespace and the roster must identify the same governance root. */
function matchesAccount(id: string, current?: GovernedAccount): current is GovernedAccount {
  return current?.id === id && current.kind === governedAccountKind(id)
}

export function canManageAccount(
  subject: string,
  id: string,
  current: GovernedAccount | undefined,
  restrict?: (subject: string, facts: OwnershipFacts) => boolean,
): current is GovernedAccount {
  return matchesAccount(id, current) && permitsOwnerAction(subject, current, restrict)
}

export function publicAccountTitle(id: string, current?: GovernedAccount) {
  if (!matchesAccount(id, current) || current.visible !== true) return
  return current.name?.trim() || id
}
