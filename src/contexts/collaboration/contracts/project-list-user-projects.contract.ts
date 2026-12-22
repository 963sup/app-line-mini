import { projectDirectoryInput, projectDirectoryOutput } from './project-address.schema.ts'

export const listUserProjectsContract = {
  operationId: 'project.project.listUserProjects',
  authentication: 'required',
  http: { method: 'GET', path: '/api/users/$username/projectsV2', status: 200 },
  input: projectDirectoryInput,
  output: projectDirectoryOutput,
} as const
