import { matching } from '../../governance/contracts/organization-public.api.ts'

export async function searchProjects(
  subject: string,
  term: string,
  owners: ReadonlySet<string>,
  read: (
    ownerId: string,
    subject: string,
  ) => Promise<Array<{ id: string; ownerId: string; title: string; number: number }>>,
) {
  let projects: Array<{
    id: string
    ownerId: string
    kind: 'project'
    title: string
    number: number
  }> = []
  for (const owner of owners) {
    const plans = await read(owner, subject)
    projects = matching(
      [...projects, ...plans.map((project) => ({ ...project, kind: 'project' as const }))],
      term,
    )
  }
  return projects
}
