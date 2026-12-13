import { IssueTemplateLibrary } from '../../features/repository'
import { useMiniAppContext } from '../../layouts/mini-app/mini-app-context'

export function IssueTemplatesPage() {
  const miniApp = useMiniAppContext()
  return miniApp && <IssueTemplateLibrary key={miniApp.account.id} subject={miniApp.account.id} />
}
