import { projectItemsInput, projectItemsOutput } from './project-address.schema.ts'

export const listUserItemsContract = {
  operationId: 'project.projectItem.listUserItems',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/users/$username/projectsV2/$project_number/items',
    status: 200,
  },
  input: projectItemsInput,
  output: projectItemsOutput,
} as const
