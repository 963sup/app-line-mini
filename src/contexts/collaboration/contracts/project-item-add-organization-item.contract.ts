import { projectInclusionInput, projectInclusionOutput } from './project-address.schema.ts'

export const addOrganizationItemContract = {
  operationId: 'project.projectItem.addOrganizationItem',
  authentication: 'required',
  http: { method: 'POST', path: '/api/orgs/$org/projectsV2/$project_number/items', status: 201 },
  input: projectInclusionInput,
  output: projectInclusionOutput,
} as const
