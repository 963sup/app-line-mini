import { projectRemovalInput, projectRemovalOutput } from './project-address.schema.ts'

export const deleteOrganizationItemContract = {
  operationId: 'project.projectItem.deleteOrganizationItem',
  authentication: 'required',
  http: {
    method: 'DELETE',
    path: '/api/orgs/$org/projectsV2/$project_number/items/$item_id',
    status: 204,
  },
  input: projectRemovalInput,
  output: projectRemovalOutput,
} as const
