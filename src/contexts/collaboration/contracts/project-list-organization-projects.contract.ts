import { projectDirectoryInput, projectDirectoryOutput } from './project-address.schema.ts'

export const listOrganizationProjectsContract = {
  operationId: 'project.project.listOrganizationProjects',
  authentication: 'required',
  http: { method: 'GET', path: '/api/orgs/$org/projectsV2', status: 200 },
  input: projectDirectoryInput,
  output: projectDirectoryOutput,
} as const
