import { createFileRoute } from '@tanstack/react-router'
import { IssueTemplateLibrary } from '../../features/repository'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

function IssueTemplatesPage() {
  const miniApp = useMiniAppContext()
  return miniApp && <IssueTemplateLibrary key={miniApp.account.id} subject={miniApp.account.id} />
}

export const Route = createFileRoute('/_mini-app/tools/templates')({
  component: IssueTemplatesPage,
})
