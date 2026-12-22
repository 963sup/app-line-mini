import { projectItemsInput, projectItemsOutput } from './project-address.schema.ts'

export const listOrganizationItemsContract = {
  operationId: 'project.projectItem.listOrganizationItems',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org/projectsV2/$project_number/items', status: 200 },
  input: projectItemsInput,
  output: projectItemsOutput,
} as const
