import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function WorkspaceHomePage({
  navigation,
  dashboardLink,
}: {
  navigation: import('react').ReactNode
  dashboardLink: import('react').ReactNode
}) {
  return (
    useMiniAppContext() && (
      <>
        <h1>首頁</h1>
        <div className="page-split">
          {navigation}
          <div className="min-w-0">{dashboardLink}</div>
        </div>
      </>
    )
  )
}
