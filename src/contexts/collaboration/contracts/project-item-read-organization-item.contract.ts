import { projectInclusionOutput, projectItemInput } from './project-address.schema.ts'

export const readOrganizationItemContract = {
  operationId: 'project.projectItem.readOrganizationItem',
  authentication: 'required',
  http: {
    method: 'GET',
    path: '/api/orgs/$org/projectsV2/$project_number/items/$item_id',
    status: 200,
  },
  input: projectItemInput,
  output: projectInclusionOutput,
} as const
