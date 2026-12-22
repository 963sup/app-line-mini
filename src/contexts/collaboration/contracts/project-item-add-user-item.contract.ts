import { projectInclusionInput, projectInclusionOutput } from './project-address.schema.ts'

export const addUserItemContract = {
  operationId: 'project.projectItem.addUserItem',
  authentication: 'required',
  http: {
    method: 'POST',
    path: '/api/users/$username/projectsV2/$project_number/items',
    status: 201,
  },
  input: projectInclusionInput,
  output: projectInclusionOutput,
} as const
