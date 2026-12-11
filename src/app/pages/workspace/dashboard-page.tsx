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
  return (
    <>
      <header className="grid gap-2">
        <h1>儀表板</h1>
        <p className="text-muted-foreground">查看指派給你的工作與待處理通知。</p>
      </header>
      {navigation}
      <CollaborationOverview {...overview} subject={session.account.id} />
    </>
  )
}
