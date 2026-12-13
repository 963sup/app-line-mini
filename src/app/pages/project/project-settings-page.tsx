import * as m from '@/app/i18n/generated/messages.js'
import { LineGroupNotifications } from '../../features/interaction'
import { LinkedRepositories } from '../../widgets/project-repositories'
import { ProjectSettings } from '../../features/project'
import { useProjectPageContext } from '../../layouts/project/project-context'

export function ProjectSettingsPage({
  ownerId,
  onDeleted,
}: {
  ownerId: string
  onDeleted: () => void
}) {
  const { project, manage, subject } = useProjectPageContext()
  if (!manage) return <p role="status">{m.no_project_manage()}</p>
  return (
    <>
      <ProjectSettings
        project={project}
        ownerId={ownerId}
        subject={subject}
        onDeleted={onDeleted}
        linkedRepositories={
          <LinkedRepositories project={project} subject={subject} ownerId={ownerId} />
        }
      />
      <LineGroupNotifications
        key={JSON.stringify([subject, ownerId, project.id])}
        subject={subject}
        resource={{ kind: 'Project', id: project.id }}
      />
    </>
  )
}
