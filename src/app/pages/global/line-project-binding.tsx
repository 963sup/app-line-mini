import { useState } from 'react'
import * as m from '@/app/i18n/generated/messages.js'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '../../feedback/failure-text'
import { LineGroupNotifications } from '../../features/interaction'
import { useProjectList } from '../../features/project'

export default function Projects({
  subject,
  ownerId,
  groupId,
}: {
  subject: string
  ownerId: string
  groupId?: string
}) {
  const list = useProjectList(subject, ownerId, { summaryOnly: true })
  const [target, setTarget] = useState<string>()
  if (list.isError) return <p role="alert">{failureText(list.error)}</p>
  if (list.isPending || list.isPlaceholderData) return <p role="status">{m.loading_projects()}</p>
  const projects = list.data.projects
  const selected = projects.find((project) => project.id === target)
  if (selected)
    return (
      <>
        <Button variant="outline" onClick={() => setTarget(undefined)}>
          {m.back()}
        </Button>
        <h2 className="font-semibold">
          #{selected.number} · {selected.title}
        </h2>
        <LineGroupNotifications
          key={selected.id}
          subject={subject}
          initialGroupId={groupId}
          resource={{ kind: 'Project', id: selected.id }}
        />
      </>
    )
  if (!projects.length) return <p>{m.no_projects()}</p>
  return projects.map((project) => (
    <Button key={project.id} variant="outline" onClick={() => setTarget(project.id)}>
      #{project.number} · {project.title}
    </Button>
  ))
}
