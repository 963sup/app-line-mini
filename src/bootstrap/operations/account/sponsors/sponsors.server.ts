import type { SponsorCommand } from '../../../../contexts/account/contracts/operations/sponsors/sponsors.input.ts'
import { adminFirestore } from '../../../../infrastructure/integrations/firebase/admin/firestore/firestore.server.ts'
import { sponsorsForAccount } from '../../../dependencies/account/firestore/sponsors.server.ts'

export function sponsorsForActor({ subject }: { subject: string }, command: SponsorCommand) {
  if (command.action !== 'list' && command.subject !== subject)
    return { status: 'forbidden' } as const
  return sponsorsForAccount(adminFirestore(), subject, command)
}
