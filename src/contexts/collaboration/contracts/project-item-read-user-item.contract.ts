import { projectInclusionOutput, projectItemInput } from './project-address.schema.ts'

export const readUserItemContract = {
  operationId: 'project.projectItem.readUserItem',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/users/$username/projectsV2/$project_number/items/$item_id',
    status: 200,
  },
  input: projectItemInput,
  output: projectInclusionOutput,
} as const
