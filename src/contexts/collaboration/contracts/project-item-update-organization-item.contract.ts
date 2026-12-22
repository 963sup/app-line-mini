import { projectInclusionOutput, projectPatchInput } from './project-address.schema.ts'

export const updateOrganizationItemContract = {
  operationId: 'project.projectItem.updateOrganizationItem',
  authentication: 'required',
  http: {
    method: 'PATCH',
    path: '/api/orgs/$org/projectsV2/$project_number/items/$item_id',
    status: 200,
  },
  input: projectPatchInput,
  output: projectInclusionOutput,
} as const
