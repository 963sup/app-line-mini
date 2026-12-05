import { resourceFields } from '../../../../integrations/http/operation.ts'
import type { ViewAction } from '../../application/ports/out/manage-views.ts'
export function parse(input: unknown): ViewAction & { subject: string } {
  const { subject, projectId, viewId, action } = resourceFields(input, [
    'subject',
    'projectId',
    'viewId',
    'action',
  ])
  if (!input || typeof input !== 'object' || !/^[a-z0-9-]{1,128}$/i.test(viewId))
    throw new Error('無效視圖識別')
  const target = { subject, projectId, viewId }
  const version = 'version' in input ? input.version : undefined
  if (
    action !== 'create' &&
    (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1)
  )
    throw new Error('無效視圖版本')
  if (action === 'delete' && typeof version === 'number') return { ...target, action, version }
  const { name, sort } = resourceFields(input, ['name', 'sort'])
  if (
    name.trim().length > 128 ||
    !('filter' in input) ||
    typeof input.filter !== 'string' ||
    input.filter.length > 128 ||
    (sort !== 'source' && sort !== 'asc' && sort !== 'desc')
  )
    throw new Error('無效名稱、篩選或排序')
  const fields = { ...target, name: name.trim(), sort, filter: input.filter.trim() } as const
  if (action === 'create') return { ...fields, action }
  if (action === 'update' && typeof version === 'number') return { ...fields, action, version }
  throw new Error('無效視圖操作')
}
