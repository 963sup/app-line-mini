import type { GroupBindingSettings } from '../../ports/out/binding/group-binding-settings.ts'
import type { ConversationPolicy } from '../../../domain/conversation/conversation.ts'
import type { ResourceScope } from '../../../../../core/resource/scope.ts'
import { isOrganizationId } from '../../../../account/contracts/index.ts'
import type { resolveLineResource } from './resolve-line-resource.ts'

/** 查核當前操作者可管理的組織儲存庫、綁定世代與 Bot 在席狀態。 */
export async function findActiveConversationBinding(
  resolved: Awaited<ReturnType<typeof resolveLineResource>>,
  resource: ResourceScope,
  groupId: string,
  access: Pick<GroupBindingSettings, 'bindings' | 'isPresent'>,
) {
  if (
    resolved.status !== 'ok' ||
    !('archived' in resolved.target) ||
    resolved.target.archived ||
    !isOrganizationId(resolved.target.ownerId)
  )
    return
  const bindings = await access.bindings(resource, groupId)
  const binding = bindings.find(
    (row) =>
      row.groupId === groupId &&
      row.state === 'active' &&
      row.ownerId === resolved.target.ownerId &&
      row.incarnation === resolved.target.incarnation,
  )
  if (binding && (await access.isPresent(binding))) return binding
}

/** 收集與派送共用同一授權條件。政策到期即停止，其餘情形核對目前有效綁定。 */
export async function permitsConversationPolicy(
  policy: ConversationPolicy,
  now: number,
  activeBinding: () => Promise<{ revision: string } | undefined>,
) {
  if (policy.expiresAt <= now) return false
  const binding = await activeBinding()
  return binding !== undefined && binding.revision === policy.bindingRevision
}
