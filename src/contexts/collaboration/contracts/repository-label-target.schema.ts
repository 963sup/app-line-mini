import { resourceFields } from '../../../core/resource/resource-input.core.ts'
import type { LabelTarget } from '../domain/repository-label.entity.ts'

export function labelTarget(data: unknown): LabelTarget {
  const { kind, id } = resourceFields(data, ['kind', 'id'])
  if (kind !== 'issue' && kind !== 'discussion') throw new Error('標籤只適用於 Issue 或 Discussion')
  return { kind, id }
}
