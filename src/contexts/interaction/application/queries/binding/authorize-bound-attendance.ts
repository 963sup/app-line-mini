import { isOrganizationId } from '../../../../account/contracts/index.ts'
import type { GroupBinding } from '../../../domain/binding/group-binding.ts'

/** 收件時重新比對綁定的所有者與世代，再套用來源儲存庫對操作者的授權。 */
export async function authorizeBoundAttendance<Access extends { archived: boolean }>(
  binding: GroupBinding,
  sources: {
    repository(): Promise<{ ownerId: string; incarnation: string } | undefined>
    attendance(): Promise<Access | undefined>
  },
) {
  if (binding.resource.kind !== 'Repository' || !isOrganizationId(binding.ownerId)) return
  const repository = await sources.repository()
  if (repository?.ownerId !== binding.ownerId || repository.incarnation !== binding.incarnation)
    return
  const access = await sources.attendance()
  return access && !access.archived ? access : undefined
}
