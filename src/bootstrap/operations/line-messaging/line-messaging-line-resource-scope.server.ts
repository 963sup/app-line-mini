import { readResourceOwnerAccess } from '../../../contexts/governance/contracts/organization-application.api.ts'
import type { TransactionScope } from '../../../core/transaction/transaction-scope.core.ts'
import type { ResourceScope } from '../../../core/resource/resource-scope.core.ts'
import { resolveLineResourceFromFacts } from '../../../contexts/communication/contracts/channel-application.api.ts'
import { accountUserExists, readAccountOwnership } from '../account/account-collaboration.server.ts'
import { readRepositoryScopeState } from '../repository/repository-collaboration.server.ts'

import { readProjectBindingScope } from '../project/project-collaboration.server.ts'

export async function resolveLineResource(
  scope: TransactionScope,
  resource: ResourceScope,
  subject: string,
) {
  return resolveLineResourceFromFacts(resource, subject, {
    canManageProjectOwner: async (ownerId) =>
      (await readResourceOwnerAccess(subject, ownerId, (id) => readAccountOwnership(id, scope)))
        ?.canManage === true,
    project: (id) => readProjectBindingScope(scope, id),
    userExists: (id) => accountUserExists(scope, id),
    account: (id) => readAccountOwnership(id, scope),
    repository: (id) => readRepositoryScopeState(scope, id),
  })
}
