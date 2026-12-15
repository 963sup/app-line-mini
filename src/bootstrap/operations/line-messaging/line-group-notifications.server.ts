import {
  bindingSettingsTarget,
  manageRepositoryGroupNotification,
} from '../../../contexts/account/contracts/application.ts'
import type { LineBindingInput } from '../../../contexts/account/contracts/application.ts'
import {
  canEnableGroupCheckIn,
  eligibleForGroupDelivery,
} from '../../../contexts/repository/contracts/application.ts'
import { resolveLineResource } from './line-resource-scope.server.ts'
import {
  lineGroupBindingAccess,
  manageLineGroupBinding,
} from '../account/line-group-bindings.server.ts'
import {
  adminFirestore,
  withFirestoreTransactionScope,
} from '../../../infrastructure/index.server.ts'

/** 在已驗證的操作者範圍內組裝查詢及寫入。兩種群組設定格式共用綁定交易。 */
export async function operateGroupSettings(
  subject: string,
  command:
    | { kind: 'scoped'; data: LineBindingInput }
    | { kind: 'legacy'; data: { repositoryId: string; action: string; groupId?: string } },
) {
  const db = adminFirestore()
  return db.runTransaction((tx) =>
    withFirestoreTransactionScope(db, tx, async (scope) => {
      const resource =
        command.kind === 'scoped'
          ? command.data.resource
          : { kind: 'Repository' as const, id: command.data.repositoryId }
      const resolved = await resolveLineResource(scope, resource, subject)
      if (resolved.status !== 'ok') return resolved
      const { target: managedScope } = resolved
      const target = bindingSettingsTarget(resource.kind, managedScope, {
        'check-in-out': managedScope.archived !== undefined && canEnableGroupCheckIn(managedScope),
        'issue-closed':
          managedScope.organizationOwned === true && eligibleForGroupDelivery(managedScope),
      })
      if (command.kind === 'scoped')
        return manageLineGroupBinding(scope, command.data, subject, target)
      return manageRepositoryGroupNotification(
        command.data,
        subject,
        target,
        lineGroupBindingAccess(scope),
        Date.now(),
      )
    }),
  )
}
