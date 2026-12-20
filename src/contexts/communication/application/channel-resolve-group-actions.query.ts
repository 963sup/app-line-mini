import type { GroupBinding } from '../domain/channel-group-binding-resource-group.aggregate.ts'
import { matchesBindingScope } from '../domain/channel-group-binding-resource-group.aggregate.ts'
import { isLineCapabilityActiveAt } from '../domain/channel-group-binding-active-line-capability.policy.ts'
import { permitsWork } from '../domain/channel-group-binding-group-work.policy.ts'

export type GroupAction =
  | 'bindings'
  | 'unbind'
  | 'progress'
  | 'report'
  | 'deliver'
  | 'check'
  | 'accept'
  | 'attendance'
  | 'recording'
  | 'summary'
  | 'question'

/** Derive only entry points. Every write still checks its own resource in its transaction. */
export async function resolveGroupActions(
  { groupId, timestamp, target }: { groupId: string; timestamp: number; target?: string },
  rows: ReadonlyArray<GroupBinding>,
  sources: {
    present: (row: GroupBinding) => Promise<boolean>
    managed: (
      resource: GroupBinding['resource'],
    ) => Promise<{ ownerId: string; incarnation?: string } | undefined>
    work: (
      id: string,
    ) => Promise<
      (Parameters<typeof permitsWork>[0] & { ownerId: string; ownerGeneration: number }) | undefined
    >
    attendance: (row: GroupBinding) => Promise<boolean>
    conversation: (row: GroupBinding) => Promise<'owner' | 'member' | 'manager-only' | undefined>
  },
) {
  const allowed = new Set<GroupAction>()
  for (const row of rows) {
    if (
      row.groupId !== groupId ||
      row.state !== 'active' ||
      !row.revision ||
      !Number.isSafeInteger(row.capturedAt) ||
      !Number.isSafeInteger(row.activatedAt) ||
      row.capturedAt > row.activatedAt ||
      !(row.activatedAt <= timestamp) ||
      !(await sources.present(row))
    )
      continue
    const { resource } = row
    const scope = await sources.managed(resource)
    const manager = scope && matchesBindingScope(row, scope)
    if (manager) {
      allowed.add('bindings')
      allowed.add('unbind')
      if (resource.kind === 'Project')
        for (const action of ['progress', 'report', 'deliver', 'check', 'accept'] as const)
          allowed.add(action)
    }
    if (resource.kind !== 'Repository') continue
    const access = await sources.work(resource.id)
    if (
      access &&
      matchesBindingScope(row, {
        ownerId: access.ownerId,
        incarnation: String(access.ownerGeneration),
      })
    ) {
      if (permitsWork(access)) allowed.add('progress')
      for (const action of ['report', 'deliver', 'check', 'accept'] as const)
        if (permitsWork(access, action)) allowed.add(action)
    }
    if (
      (!target || target === resource.id) &&
      isLineCapabilityActiveAt(row, 'check-in-out', timestamp) &&
      (await sources.attendance(row))
    )
      allowed.add('attendance')
    const role = await sources.conversation(row)
    if (role && manager) allowed.add('recording')
    if (role === 'owner') allowed.add('summary')
    if (role === 'owner' || role === 'member') allowed.add('question')
  }
  return allowed
}
