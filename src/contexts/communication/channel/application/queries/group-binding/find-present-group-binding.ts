import type { GroupBindingSettings } from '../../ports/out/group-binding/group-binding-settings.ts'
import type { ResourceScope } from '../../../../../../core/resource/scope.ts'
import { matchesBindingScope } from '../../../domain/group-binding/resource-group.ts'

/** Resolves the enabled binding for the current resource ownership generation and verifies Bot presence. */
export async function findPresentGroupBinding(
  resource: ResourceScope,
  groupId: string,
  scope: { ownerId: string; incarnation?: string },
  access: Pick<GroupBindingSettings, 'bindings' | 'isPresent'>,
) {
  const bindings = await access.bindings(resource, groupId)
  const binding = bindings.find(
    (row) => row.groupId === groupId && row.state === 'active' && matchesBindingScope(row, scope),
  )
  if (binding && (await access.isPresent(binding))) return binding
}
