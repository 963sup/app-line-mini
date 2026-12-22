import { projectInclusionOutput, projectPatchInput } from './project-address.schema.ts'

export const updateUserItemContract = {
  operationId: 'project.projectItem.updateUserItem',
  authentication: 'required',
  http: {
    method: 'PATCH',
    path: '/api/users/$username/projectsV2/$project_number/items/$item_id',
    status: 200,
  },
  input: projectPatchInput,
  output: projectInclusionOutput,
} as const
