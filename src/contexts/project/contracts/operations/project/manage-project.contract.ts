import * as v from 'valibot'
import { resourceFieldSchema as resourceId } from '../../../../../core/resource/input.ts'
import { isOrganizationId } from '../../../../account/contracts/index.ts'

const target = {
  id: resourceId,
  organizationId: v.exactOptional(v.custom<string>(isOrganizationId, '無效的組織識別')),
}
const expectedVersion = v.pipe(v.number(), v.safeInteger(), v.minValue(0, '無效的專案版本'))
const output = v.object({
  status: v.picklist(['ok', 'invalid', 'conflict', 'forbidden', 'unauthenticated']),
})

const rename = {
  operationId: 'project.project.rename',
  input: v.object({ action: v.literal('rename'), ...target, title: resourceId }),
} as const

const close = {
  operationId: 'project.project.close',
  input: v.object({ action: v.literal('close'), ...target, expectedVersion }),
} as const

const reopen = {
  operationId: 'project.project.reopen',
  input: v.object({ action: v.literal('reopen'), ...target, expectedVersion }),
} as const

const deleteProject = {
  operationId: 'project.project.delete',
  input: v.object({ action: v.literal('delete'), ...target }),
} as const

export const contract = {
  authentication: 'required',
  actions: { rename, close, reopen, delete: deleteProject },
  input: v.variant(
    'action',
    [rename.input, close.input, reopen.input, deleteProject.input],
    '無效的資源操作',
  ),
  output,
  http: { method: 'POST', path: '/api/project/manage', status: 200 },
} as const
