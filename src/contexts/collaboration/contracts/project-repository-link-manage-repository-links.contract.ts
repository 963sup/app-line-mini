import * as v from 'valibot'
import { resourceFieldSchema } from '../../../core/resource/resource-input.core.ts'

const target = {
  subject: resourceFieldSchema,
  projectId: resourceFieldSchema,
  repositoryId: resourceFieldSchema,
}

const output = v.object({
  status: v.picklist(['ok', 'conflict', 'forbidden', 'not-found', 'unauthenticated']),
})

const link = {
  operationId: 'project.repositoryLink.link',
  input: v.object({ action: v.literal('link'), ...target }),
} as const

const unlink = {
  operationId: 'project.repositoryLink.unlink',
  input: v.object({ action: v.literal('unlink'), ...target }),
} as const

export const manageRepositoryLinksContract = {
  authentication: 'required',
  actions: { link, unlink },
  input: v.variant('action', [link.input, unlink.input], '無效的導覽連結操作'),
  output,
} as const
