import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'
import { resolveLineResource as resolveResource } from '../../../contexts/interaction/contracts/application.ts'
import { eligibleForGroupDelivery } from '../../../contexts/notification/contracts/application.ts'
import { accountUserExists, readAccountOwnership } from '../account/collaboration.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import { readRepositoryNotificationState } from '../repository/collaboration.server.ts'

export async function resolveLineResource(
  scope: TransactionScope,
  resource: ResourceScope,
  subject: string,
) {
  return resolveResource(resource, subject, {
    userExists: (id) => accountUserExists(scope, id),
    async account(id) {
      const facts = await readAccountOwnership(id, scope)
      return facts && { manageable: mayManageOwners(subject, facts), teams: facts.teams }
    },
    async repository(id) {
      const state = await readRepositoryNotificationState(scope, id)
      return state && { ...state, issueDelivery: eligibleForGroupDelivery(state) }
    },
  })
}
