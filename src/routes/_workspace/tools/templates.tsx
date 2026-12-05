import { createFileRoute } from '@tanstack/react-router'
import { IssueTemplateLibrary } from '../../../contexts/repository/ui'
import { useWorkspace } from '../-workspace-context'

export const Route = createFileRoute('/_workspace/tools/templates')({ component: TemplatesTool })

function TemplatesTool() {
  const workspace = useWorkspace()
  return workspace && <IssueTemplateLibrary key={workspace.account.id} subject={workspace.account.id} />
}
