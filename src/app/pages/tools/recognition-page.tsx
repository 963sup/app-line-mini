import { RecognitionReview } from '../../workflows/contract-registration'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function RecognitionToolPage() {
  const miniApp = useMiniAppContext()
  if (!miniApp) return null
  return (
    <RecognitionReview
      key={miniApp.account.id}
      subject={miniApp.account.id}
      ownerId={miniApp.selected?.id ?? miniApp.account.id}
    />
  )
}
