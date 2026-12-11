import type { ReactNode } from 'react'
import { useMiniAppContext } from '../../layouts/workspace/workspace-context'
import { Card, CardContent, CardHeader, CardTitle } from '../../../shadcn/components/ui/card'

export function PlaygroundJourneyPage({
  section,
  repository,
  project,
  appointment,
  attendance,
  notifications,
}: {
  section: 'scenarios' | 'activity'
  repository?: ReactNode
  project?: ReactNode
  appointment?: ReactNode
  attendance?: ReactNode
  notifications?: ReactNode
}) {
  const account = useMiniAppContext()?.account
  return (
    <section className="grid gap-4" aria-labelledby="playground-journey-heading">
      <h1 id="playground-journey-heading" className="text-2xl font-semibold">
        {section === 'scenarios' ? '業務情境' : '操作與事件'}
      </h1>
      {!repository || !project ? (
        <p>請開啟 Playground 種子指令輸出的網址，載入示範資源。</p>
      ) : section === 'scenarios' ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>將儲存庫 Issue 納入專案規劃</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal space-y-3 pl-5">
                <li>{repository}，建立 Issue，並從明細選擇「加入 Project」。</li>
                <li>選擇 Demo Project 並確認收錄。</li>
                <li>{project}，確認 Issue 出現在專案項目中。</li>
              </ol>
            </CardContent>
          </Card>
          {appointment && (
            <Card>
              <CardHeader>
                <CardTitle>
                  <h2>變更跨日交接時段</h2>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {appointment}，改期後重新整理，確認 UTC 起訖與版本，再取消安排。
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>Issue 收錄驗證</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3">
              <dl className="grid gap-2 sm:grid-cols-[auto_1fr]">
                <dt>Actor</dt>
                <dd>
                  {account ? `目前登入：${account.displayName}（${account.id}）` : '尚未登入'}
                </dd>
                <dt>Resource</dt>
                <dd>Demo Repository 的 Issue 與 Demo Project 的項目</dd>
                <dt>Action</dt>
                <dd>建立 Issue、收錄到專案</dd>
                <dt>Authorization</dt>
                <dd>提交時由正式入口檢查建立資格、專案寫入與 Issue 存取。</dd>
                <dt>Policy</dt>
                <dd>來源用例檢查可收錄的資源及重複收錄。</dd>
                <dt>State</dt>
                <dd>
                  {repository} · {project}
                </dd>
                <dt>Event</dt>
                <dd>此收錄流程的事件投遞目前沒有公開觀測入口。</dd>
              </dl>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>
                <h2>資源活動與通知結果</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-4">
              {attendance}
              {notifications}
              {appointment}
            </CardContent>
          </Card>
        </>
      )}
    </section>
  )
}
