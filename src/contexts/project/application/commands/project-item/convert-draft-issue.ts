import { projectAccess } from '../../services/project/project-access.ts'
import type { ProjectAccess, ProjectOwner } from '../../services/project/project-access.ts'
import type {
  Conversion,
  ConversionIntent,
} from '../../ports/out/project-item/convert-draft-issue.ts'

export async function convertDraftIssue(
  intent: ConversionIntent,
  allowed: boolean,
  convert: Conversion,
) {
  if (!allowed) return { status: 'forbidden' } as const
  return (await convert(intent)) ? ({ status: 'ok' } as const) : ({ status: 'conflict' } as const)
}

/** Recheck both independent sources before attempting atomic conversion or replay. */
export async function convertDraftIssueForActor(
  subject: string,
  input: ConversionIntent & { subject: string },
  sources: ProjectAccess & {
    destination: (subject: string, id: string) => Promise<ProjectOwner | undefined>
    convert: (subject: string, project: ProjectOwner, repository: ProjectOwner) => Conversion
  },
) {
  if (subject !== input.subject) return { status: 'forbidden' } as const
  const [project, repo] = await Promise.all([
    projectAccess(subject, input.projectId, sources),
    sources.destination(subject, input.repositoryId),
  ])
  if (!project || !repo) return { status: 'not-found' } as const
  return convertDraftIssue(input, project.canManage, sources.convert(subject, project, repo))
}
