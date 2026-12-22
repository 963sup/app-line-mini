import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'
import { isOrganizationId } from '../../governance/contracts/organization-public.api.ts'

const target = {
  id: resourceFieldSchema,
  organizationId: v.exactOptional(v.custom<string>(isOrganizationId, '無效的組織識別')),
}
const expectedVersion = v.pipe(v.number(), v.safeInteger(), v.minValue(0, '無效的專案版本'))
const changeOutput = v.object({
  status: v.picklist(['ok', 'conflict', 'forbidden', 'unauthenticated']),
})
const renameOutput = v.union([changeOutput, v.object({ status: v.literal('invalid') })])

const rename = {
  operationId: 'project.project.rename',
  input: v.object({ action: v.literal('rename'), ...target, title: resourceFieldSchema }),
  output: renameOutput,
} as const

const close = {
  operationId: 'project.project.close',
  input: v.object({ action: v.literal('close'), ...target, expectedVersion }),
  output: changeOutput,
} as const

const reopen = {
  operationId: 'project.project.reopen',
  input: v.object({ action: v.literal('reopen'), ...target, expectedVersion }),
  output: changeOutput,
} as const

const deleteProject = {
  operationId: 'project.project.delete',
  input: v.object({ action: v.literal('delete'), ...target }),
  output: changeOutput,
} as const

const actions = { rename, close, reopen, delete: deleteProject }
export const manageProjectContract = {
  authentication: 'required',
  actions,
  input: v.variant(
    'action',
    [rename.input, close.input, reopen.input, deleteProject.input],
    '無效的資源操作',
  ),
  outputFor({ action }: { action: keyof typeof actions }) {
    return actions[action].output
  },
  http: { method: 'POST', path: '/api/projects/settings', status: 200 },
} as const
