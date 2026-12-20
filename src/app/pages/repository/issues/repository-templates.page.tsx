import { createFileRoute } from '@tanstack/react-router'
import { IssueTemplateLibrary } from '../../../features/repository/repository-public.entry'
import { useMiniAppContext } from '../../../layouts/mini-app/mini-app-context.model'

function IssueTemplatesPage() {
  const miniApp = useMiniAppContext()
  return miniApp && <IssueTemplateLibrary key={miniApp.account.id} subject={miniApp.account.id} />
}

export const Route = createFileRoute('/_mini-app/templates')({
  component: IssueTemplatesPage,
})
