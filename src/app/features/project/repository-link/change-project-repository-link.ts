import { run } from '../../../../routes/functions/project/repository-link/manage-repository-links.functions'

export async function changeProjectRepositoryLink(command: {
  action: 'link' | 'unlink'
  projectId: string
  repositoryId: string
  subject: string
}) {
  const result = await run({ data: command })
  if (result.status !== 'ok') throw result
}
