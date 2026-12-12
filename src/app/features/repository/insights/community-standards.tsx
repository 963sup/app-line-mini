import { useQuery } from '@tanstack/react-query'
import {
  communityStandards,
  type VersionScope,
} from '../../../../contexts/repository/contracts/client.ts'
import { versionOptions } from '../version-control/version-queries'
import { CheckCircle2, Circle } from 'lucide-react'
import { Button } from '@/shadcn/components/ui/button'
import { failureText } from '@/app/feedback/failure-text'
import type { ReactNode } from 'react'

/** Renders the source checklist as a shared resource list. */
export function CommunityStandards({
  scope,
  description,
  browse,
}: {
  scope: VersionScope
  description?: string
  browse: ReactNode
}) {
  const query = useQuery(versionOptions(scope))
  if (query.isPending) return <p role="status">載入規範…</p>
  if (query.isError)
    return (
      <p role="alert">
        {failureText(query.error)}{' '}
        <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
          重試
        </Button>
      </p>
    )
  const view = query.data
  const head = view.branches.find((b) => b.name === view.defaultBranch)
  const commit = view.commits.find((c) => c.id === head?.headCommitId)
  const rows = communityStandards(commit, description)
  return (
    <section className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        以目前描述及預設分支中的非空規範文字文件檢查。這是存在性檢查，不代表內容合規或已啟用模板。既有
        Files／Wiki 尚未納入規範識別。
      </p>
      <p className="text-sm font-medium">
        {rows.filter((r) => r.present).length} / {rows.length} 已存在
      </p>
      <ul className="resource-list">
        {rows.map((row) => (
          <li key={row.name} className="resource-list-row flex items-center gap-2 text-sm">
            {row.present ? (
              <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
            ) : (
              <Circle className="size-4 text-muted-foreground" aria-hidden="true" />
            )}
            <span className="flex-1">{row.name}</span>
            <span>
              {row.present
                ? '已存在'
                : commit || row.name === 'Description'
                  ? '未建立'
                  : '尚未初始化'}
            </span>
          </li>
        ))}
      </ul>
      {browse}
    </section>
  )
}
