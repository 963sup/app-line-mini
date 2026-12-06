import { createFileRoute, Link } from '@tanstack/react-router'
import { IssueTemplateLibrary } from '../../../contexts/repository/ui'
import { useWorkspace } from '../-workspace-context'

export const Route = createFileRoute('/_workspace/tools/templates')({ component: TemplatesTool })

function TemplatesTool() {
  const workspace = useWorkspace()
  return workspace && (
    <div className="grid gap-4">
      <Link to="/rich-menu" className="w-fit underline">Rich Menu 編輯器</Link>
      <IssueTemplateLibrary key={workspace.account.id} subject={workspace.account.id} />
    </div>
  )
}
