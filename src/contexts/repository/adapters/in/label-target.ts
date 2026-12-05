import { resourceFields } from '../../../../integrations/http/operation.ts'
import type { LabelTarget } from '../../domain/label.ts'
export function labelTarget(data: unknown): LabelTarget {
  const { kind, id } = resourceFields(data, ['kind', 'id'])
  if (kind !== 'issue' && kind !== 'discussion') throw new Error('標籤只適用於 Issue 或 Discussion')
  return { kind, id }
}
