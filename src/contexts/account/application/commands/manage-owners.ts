import type { OwnershipServices } from '../ports/out/manage-owners.ts'

export type OwnerCommand = { action: 'create' | 'inspect'; accountId: string; name?: string; organizationId?: string } |
  { action: 'rename'; accountId: string; expectedVersion: number; name: string } |
  { action: 'delete'; accountId: string; expectedVersion: number } |
  { action: 'grant' | 'remove' | 'transfer'; accountId: string; expectedVersion: number; userId: string }

export function execute(subject: string, input: OwnerCommand, services: OwnershipServices) {
  if (input.action === 'create') return services.create(input.accountId, subject, input.name, input.organizationId)
  if (input.action === 'inspect') return services.inspect(input.accountId, subject)
  if (input.action === 'rename') return services.rename(subject, input.accountId, input.expectedVersion, input.name)
  if (input.action === 'delete') return services.remove(subject, input.accountId, input.expectedVersion)
  if (!('userId' in input)) throw new Error('missing ownership change')
  const { action, userId } = input
  return services.change(subject, input.accountId, input.expectedVersion, facts => {
    if (action === 'remove') return { ...facts, directOwners: facts.directOwners.filter(id => id !== userId) }
    if (!facts.members.includes(userId)) return null
    const owners = new Set(facts.directOwners)
    if (action === 'transfer') owners.delete(subject)
    owners.add(userId)
    return { ...facts, directOwners: [...owners] }
  })
}
