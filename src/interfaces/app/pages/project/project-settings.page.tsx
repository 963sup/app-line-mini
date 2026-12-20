import { Suspense } from 'react'
import type { ReactNode } from 'react'
import * as m from '@/interfaces/app/i18n/generated/messages.js'
import { LineGroupNotifications } from '../../features/interaction/interaction-public.entry'
import { LinkedRepositories } from '../../widgets/project-repositories/project-repositories-public.entry'
import { ProjectSettings } from '../../features/project/project-public.entry'
import { useProjectPageContext } from '../../layouts/project/project-context.model'

export function ProjectSettingsPage({
  ownerId,
  onDeleted,
  panel,
  navigation,
}: {
  ownerId: string
  onDeleted: () => void
  panel?: 'integrations'
  navigation: ReactNode
}) {
  const { project, manage, subject } = useProjectPageContext()
  if (!manage) return <p role="status">{m.no_project_manage()}</p>
  return (
    <div className="page-split">
      {navigation}
      <div className="repository-content grid min-w-0 gap-4">
        {panel === 'integrations' ? (
          <Suspense fallback={null}>
            <LineGroupNotifications
              key={JSON.stringify([subject, ownerId, project.id])}
              subject={subject}
              resource={{ kind: 'Project', id: project.id }}
            />
          </Suspense>
        ) : (
          <ProjectSettings
            project={project}
            ownerId={ownerId}
            subject={subject}
            onDeleted={onDeleted}
            linkedRepositories={
              <LinkedRepositories project={project} subject={subject} ownerId={ownerId} />
            }
          />
        )}
      </div>
    </div>
  )
}
