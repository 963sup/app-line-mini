import { projectRemovalInput, projectRemovalOutput } from './project-address.schema.ts'

export const deleteUserItemContract = {
  operationId: 'project.projectItem.deleteUserItem',
  authentication: 'required',
  http: {
    method: 'DELETE',
    path: '/api/users/$username/projectsV2/$project_number/items/$item_id',
    status: 204,
  },
  input: projectRemovalInput,
  output: projectRemovalOutput,
} as const
