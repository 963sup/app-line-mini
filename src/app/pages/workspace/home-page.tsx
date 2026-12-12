import { lazy, Suspense, type ReactNode } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shadcn/components/ui/card'
import { failureText } from '@/app/feedback/failure-text'

const ConversationTimeline = lazy(async () => ({
  default: (await import('../../features/conversation/conversation')).ConversationTools,
}))

export function WorkspaceHomePage({
  repositoriesLink,
  projectsLink,
  starsLink,
  toolsLink,
}: {
  repositoriesLink: (ownerId: string) => ReactNode
  projectsLink: (ownerId: string) => ReactNode
  starsLink: ReactNode
  toolsLink: ReactNode
}) {
  const session = useMiniAppContext()
  if (!session) return null
  const { account, directory, selected } = session
  const ownerId = selected?.kind !== 'Enterprise' ? selected?.id : undefined
  return (
    <>
      <header className="grid gap-2">
        <h1>首頁</h1>
        <p className="text-muted-foreground">歡迎回來，{account.displayName}。</p>
      </header>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>目前工作區</CardTitle>
            {selected && <CardDescription>{selected.name}</CardDescription>}
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {directory?.isError ? (
              <p role="alert">{failureText(directory.error)}</p>
            ) : ownerId ? (
              <>
                {repositoriesLink(ownerId)}
                {projectsLink(ownerId)}
              </>
            ) : selected ? (
              <p>從導覽選擇個人帳戶或組織，即可開啟程式庫與專案。</p>
            ) : (
              <p role="status">載入工作區中…</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>捷徑</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            {starsLink}
            {toolsLink}
          </CardContent>
        </Card>
      </div>
      <Suspense fallback={<p role="status">載入時間軸…</p>}>
        <ConversationTimeline key={account.id} view="timeline" subject={account.id} />
      </Suspense>
    </>
  )
}
