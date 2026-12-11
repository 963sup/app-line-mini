import type { GroupBinding } from '../binding/group-binding.ts'
import type { LineCapability } from '../capability/capabilities.ts'

export function activeLineCapability(
  binding: Pick<GroupBinding, 'state' | 'activatedAt' | 'capabilities'>,
  capability: LineCapability,
  occurredAt: number,
) {
  const enabledAt = binding.capabilities[capability]
  return (
    binding.state === 'active' &&
    Number.isFinite(binding.activatedAt) &&
    typeof enabledAt === 'number' &&
    Number.isFinite(enabledAt) &&
    Number.isFinite(occurredAt) &&
    Math.max(binding.activatedAt, enabledAt) <= occurredAt
  )
}
