import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'
import { resolveLineResourceFromFacts as resolveResource } from '../../../contexts/iam/contracts/application.ts'
import { accountUserExists, readAccountOwnership } from '../account/collaboration.server.ts'
import { readRepositoryScopeState } from '../repository/collaboration.server.ts'

import { readProjectBindingScope } from '../project/collaboration.server.ts'

export async function resolveLineResource(
  scope: TransactionScope,
  resource: ResourceScope,
  subject: string,
) {
  return resolveResource(resource, subject, {
    project: (id) => readProjectBindingScope(scope, id),
    userExists: (id) => accountUserExists(scope, id),
    account: (id) => readAccountOwnership(id, scope),
    repository: (id) => readRepositoryScopeState(scope, id),
  })
}
