import type { TransactionScope } from '../../../core/transaction/scope.ts'
import type { ResourceScope } from '../../../core/resource/scope.ts'
import { resolveLineResource as resolveResource } from '../../../contexts/interaction/contracts/application.ts'
import { accountUserExists, readAccountOwnership } from '../account/collaboration.server.ts'
import { mayManageOwners } from '../iam/account-access.server.ts'
import { readRepositoryScopeState } from '../repository/collaboration.server.ts'

import { readProjectBindingScope } from '../project/collaboration.server.ts'
import { readResourceOwnerAccess } from '../iam/resource-owner-access.server.ts'

export async function resolveLineResource(
  scope: TransactionScope,
  resource: ResourceScope,
  subject: string,
) {
  return resolveResource(resource, subject, {
    async project(id) {
      const project = await readProjectBindingScope(scope, id)
      if (!project) return undefined
      const access = await readResourceOwnerAccess(subject, project.ownerId, scope)
      return { ...project, manageable: access?.canManage === true }
    },
    userExists: (id) => accountUserExists(scope, id),
    async account(id) {
      const facts = await readAccountOwnership(id, scope)
      return facts && { manageable: mayManageOwners(subject, facts), teams: facts.teams }
    },
    repository: (id) => readRepositoryScopeState(scope, id),
  })
}
