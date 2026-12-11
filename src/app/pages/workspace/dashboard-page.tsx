import type { ComponentProps, ReactNode } from 'react'
import { CollaborationOverview } from '../../widgets/workspace'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'

export function DashboardPage({
  navigation,
  ...overview
}: {
  navigation: ReactNode
} & Omit<ComponentProps<typeof CollaborationOverview>, 'subject'>) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, selected } = session
  return (
    <>
      <h1>儀表板</h1>
      <div className="page-split">
        {navigation}
        <dl className="grid min-w-0 max-w-2xl gap-4 lg:grid-cols-2">
          <div className="rounded-lg border p-4">
            <dt>登入帳戶</dt>
            <dd className="mt-2 font-semibold [overflow-wrap:anywhere]">{account.displayName}</dd>
          </div>
          <div className="rounded-lg border p-4">
            <dt>選定帳戶類型</dt>
            <dd className="mt-2 font-semibold [overflow-wrap:anywhere]">
              {selected
                ? { User: '個人帳戶', Enterprise: '企業', Organization: '組織' }[selected.kind]
                : '尚未取得'}
            </dd>
          </div>
        </dl>
        <CollaborationOverview {...overview} subject={account.id} />
      </div>
    </>
  )
}
